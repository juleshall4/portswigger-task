## Contract Review

![Contract review preview](docs/images/preview.png)

An AI-assisted way to direct a legal reviewer's attention to the parts of a contract that matter most, so they can review documents more efficiently.

> The tool directs attention. It does not make legal judgements.

This is a small prototype using [GPT-5.6 Luna](https://developers.openai.com/api/docs/models/gpt-5.6-luna) and [GPT-5.6 Terra](https://developers.openai.com/api/docs/models/gpt-5.6-terra) to scan through contract documents and identify two broad types of content:

- text that is likely to be familiar boilerplate
- text that is likely to be worth reading more closely

Likely boilerplate is shown in grey, diverting attention away from it. You can read it by hovering over it and clearing the de-emphasis.

The parts most likely to need a closer read are highlighted in amber, directing the reader's attention towards them. Each highlight has a short AI summary if needed, and each highlight can be clicked to navigate through the document.

The export button creates a short notes page for your own review or to hand off to someone else. It contains a summary of the likely points to be read. It uses the same naming convention as the source document, with `-notes` added to keep the files associated in the file system.

## Why it exists

This area of the brief immediately grabbed my attention:

> Like a lot of companies, our small in-house legal team gets a steady stream of low-stakes, fairly standard commercial contracts to review - mutual NDAs, small customer order forms, that kind of thing. Most are 80% boilerplate.

That felt like the most actionable and immediate opportunity for this small prototype.

I deliberately did not make questions, answers, or suggested amendments the main focus of this version. The right answer to that often depends on context outside the contract itself, such as an email thread, commercial deal, customer relationships, internal policy, or the company's preferred position.

For this version, I wanted to keep the scope narrower and safer: help the reviewer find the likely important parts of a document while keeping the judgement with them.

## How the workflow works

From the reviewer's point of view, the workflow is intentionally simple:

1. Upload one or more PDF documents.
2. Read the amber highlights and their optional AI summaries.
3. Click through the findings to navigate between them.
4. Hover over grey text and clear the de-emphasis when you want to read it.
5. Add notes to the findings.
6. Optionally generate Debug Notes when you want to inspect the analysis decisions.
7. Export a notes page for your own review or to hand off to someone else.

The exact contract wording and format stays visible in the document throughout. The reviewer can still read everything; the interface simply changes what gets attention first.

## Architecture and model pipeline

PDFs are visual documents, but the models are given text. In the browser, PDF.js extracts the words and where they appear on each page, then groups them into small chunks. Those text chunks are sent to a TanStack server function, which calls the OpenAI Responses API.

```mermaid
flowchart LR
    subgraph PREP["1 · Prepare text"]
        direction TB
        A["Extract words from PDF"] --> B["Keep page positions"]
        B --> C["Split into small chunks"]
    end

    subgraph MODELS["2 · Run model passes"]
        direction TB
        D["GPT-5.6 Luna<br/>label every segment"] --> E["Keep only `look` segments"]
        E --> F["GPT-5.6 Terra<br/>group and summarise"]
    end

    subgraph CHECK["3 · Check output"]
        direction TB
        G["Check response format"] --> H["Check findings<br/>against source text"]
        H --> I["Validated findings"]
    end

    C --> D
    F --> G

    classDef input fill:#eaf5ff,stroke:#6ca6d8,color:#102a43;
    classDef ai fill:#fff4dc,stroke:#d29b32,color:#3d2b0b;
    classDef check fill:#e9f7ef,stroke:#65a87b,color:#173524;

    class A,B,C input;
    class D,E,F ai;
    class G,H,I check;

    style PREP fill:#f7fbff,stroke:#9fc7e6,stroke-width:1px
    style MODELS fill:#fffbf2,stroke:#e0bd73,stroke-width:1px
    style CHECK fill:#f8faf9,stroke:#a9cdb5,stroke-width:1px
```

### First pass

[GPT-5.6 Luna](https://developers.openai.com/api/docs/models/gpt-5.6-luna) is the sorting pass. It looks at every text segment and gives it one of two labels:

- `ignore`: likely familiar boilerplate
- `look`: unusual, deal-specific, uncertain, or not confidently boilerplate

This is a reading-priority signal, not a legal judgement. Luna does not create summaries or recommendations. If it is uncertain, the segment is marked `look`, and document chunks can be analysed in parallel.

### Second pass

[GPT-5.6 Terra](https://developers.openai.com/api/docs/models/gpt-5.6-terra) is the clean-up pass. It only sees the `look` segments and their exact source text. It:

- merges candidates that belong to the same clause
- discards unsupported or ordinary boilerplate candidates
- creates a short title and summary

It is not asked to decide whether a clause is acceptable or suggest changes. Because it only sees the shortlist, it does not need to reread the whole contract.

### Validation

Before showing anything, the app checks that every piece of text received a label, every finding points to real source text, and no duplicate or invented references were added. It keeps summaries short, rebuilds quotations from the original text, and does not show findings that fail these checks. Together, these checks make the output more reliable while keeping the document as the source of truth.

### Debug Notes

Debug Notes are optional and separate from the initial review. They use the stored analysis trace and make a smaller Terra request to explain the existing decisions without rerunning or changing the review.

## Cost and usage

The two-pass process also helps to control cost. The cheaper [GPT-5.6 Luna](https://developers.openai.com/api/docs/models/gpt-5.6-luna) handles the broad first read because every chunk needs to be considered. The more expensive [GPT-5.6 Terra](https://developers.openai.com/api/docs/models/gpt-5.6-terra) is reserved for the smaller set of passages Luna marks as worth looking at, rather than paying for it to reread the whole document.

For this prototype only, completed reviews are cached in memory while the browser tab is open, so switching documents does not call the models again. Debug Notes are only generated when requested. Reloading or closing the tab clears the session and requires the documents to be imported again. Document and output limits also cap usage; production would add proper budgets, rate limits, and spend alerts.

At the time of writing, converted roughly to GBP, Luna costs about £0.15 input / £0.89 output per million tokens and Terra about £1.48 / £8.90.

A typical text-based contract costs roughly **£0.02–£0.04** to review — approximately **£2–£4 for 100 PDFs** or **£20–£40 for 1,000 PDFs**. These are estimates and vary with document length.

## Evaluation plan

In production, I would evaluate this in two phases: first, whether it can identify passages that reviewers consider important; and second, whether it helps a reviewer complete the work faster without missing them.

### Phase one: can it find the same things?

I would create a representative first test set of sample documents and ask a large sample of experienced reviewers to independently label the passages that deserve attention, based on the raw contract text. Importance is subjective to a degree, so I would use agreement across the labels to create a reference set, while recording disagreements rather than relying on one person's judgement.

I would compare the AI's findings with this reference set. This phase would be purely about detection: did the AI highlight the passages that reviewers considered important?

The main measures would be:

- recall of important passages
- false negatives, especially important clauses that were missed
- precision of the highlighted passages
- whether the summaries accurately reflect the raw text

### Phase two: does it make the review faster?

I would only move to this phase once Phase one had shown that the tool can reliably identify the same important passages as the reviewers.

I would use a separate second test set made up of document pairs. Each pair would match on style, structure, amount of text, and number and type of clauses, while differing in its actual wording, order of clauses and content. The same reviewer would complete one document with the tool and its counterpart without it, with the order varied to reduce learning and fatigue effects. I would repeat this within-reviewer comparison across several reviewers.

With the reviewer's consent, a test build could use a hidden timer and event logging. Keeping these measures out of the interface would avoid influencing or pressuring the reviewer during the test.

I would compare total review time, time to find the important passages, and whether anything was missed. This phase would test whether the tool improves efficiency, rather than just agreeing with the initial labels.

Separately, I would test difficult or misleading documents to make sure the tool flags uncertainty instead of dismissing text as boilerplate.

## Security and privacy considerations

This is a prototype for trusted test documents, not production legal software.

The raw PDF, extracted text, findings, and reviewer notes are kept in memory for the active browser tab only. They are not written to IndexedDB, `localStorage`, or permanent browser storage. Clear session, reloading, or closing the tab removes this state, although browser session restoration and memory inspection are not security guarantees.

The model request sends extracted text and segment identifiers rather than the PDF binary itself. The API key is read by the server-side function, and requests use `store: false`. API, hosting, error, and access logs still need separate review.

The model is not given tools, access to other documents, or permission to take external actions.

There is an important limitation: prompt-injection protections are not implemented yet. A PDF can contain hidden text or instructions designed to manipulate a model. Because of that, the current build should not be used with untrusted or sensitive contracts.

The repository includes pre-approved test documents in [`docs/`](docs/) for testing the live demo.

Before using a system like this in production, I would add:

- Look for prompt injection using fixed rules and a separate model check.
- Stop processing if a safety check fails.
- Display model output safely as plain text.
- Require sign-in and restrict document access.
- Decide what is stored, for how long, and what gets logged.
- Test against hidden, encoded, multilingual, and cross-page attacks.

## Known limitations

- Image-only or scanned PDFs will not work because there is no OCR workflow yet.
- Fixed document-size limits apply, and the model can still miss or over-highlight passages. Findings should be checked against the original document.
- Session memory is prototype-only, not production document management, access control, or audit history. Reloading the page clears the session.

## Local setup

For the easiest way to try it, I highly recommend using my self-hosted version at [portswigger.julian-hall.com](https://portswigger.julian-hall.com).

I have provided pre-approved test documents in [`docs/`](docs/) for trying the live demo or running the project locally.

This project uses Bun.

```bash
bun install
```

Create a `.env.local` file in the project root:

```bash
OPENAI_API_KEY=your_api_key_here
```

Start the development server:

```bash
bun run dev
```

Then open [http://localhost:3000/demo](http://localhost:3000/demo).

Useful checks:

```bash
bun run test
bun run check
bun run build
```

## Demo

- Local demo: [http://localhost:3000/demo](http://localhost:3000/demo)
- Source code: [GitHub repository](https://github.com/juleshall4/portswigger-task)
- Hosted demo: [portswigger.julian-hall.com](https://portswigger.julian-hall.com)

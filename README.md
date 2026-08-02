## Portswigger Task

![Contract review preview](docs/images/preview.png)

An AI-assisted way to direct a legal reviewer's attention to the parts of a contract that matter most, so they can review documents more efficiently.

> The tool directs attention. It does not make legal judgements.

This is a small prototype using [GPT-5.6 Luna](https://developers.openai.com/api/docs/models/gpt-5.6-luna) and [GPT-5.6 Terra](https://developers.openai.com/api/docs/models/gpt-5.6-terra) to scan through contract documents and identify two broad types of content:

- text that is likely to be familiar boilerplate
- text that is likely to be worth reading more closely

Likely boilerplate is shown in grey, diverting attention away from it. You can read it by hovering over it and clearing the de-emphasis.

The parts that are most worth reading are highlighted in amber, directing the readers attention towards them. Each highlight has a short AI summary if needed, and each highlight can be clicked to navigate through the document.

The export button creates a short notes page for your own review or to hand off to someone else. It contains a summary of the likely points to be read. It uses the same naming convention as the source document, with `-notes` added to keep the files associated in the file system.

## Why it exists

This area of the brief immediately grabbed my attention:

> Like a lot of companies, our small in-house legal team gets a steady stream of low-stakes, fairly standard commercial contracts to review - mutual NDAs, small customer order forms, that kind of thing. Most are 80% boilerplate.

That felt like the most actionable and immediate opportunity for this small prototype.

I deliberately did not make questions, answers, or suggested amendments the main focus of this version. The right answer to that often depends on context outside the contract itself. A good answer might depend on an email thread, commercial deal, customer relationships, internal policy, or the company's preferred position.

For this version, I wanted to keep the scope narrower and safer: help the reviewer find the likely important parts of a document while keeping the judgement with them.

## How the workflow works

The workflow is intentionally simple:

1. Upload one or more PDF documents.
2. Extract the text from each page in the browser.
3. Split the text into small, page-aware segments.
4. Ask the first model pass to classify every segment as either likely boilerplate or worth looking at.
5. Send only the potential findings to a second model pass.
6. Merge related passages, remove unsupported candidates, and create short summaries.
7. Validate that every finding refers back to real source text.
8. Show the findings as highlights in the PDF viewer.
9. Let the reviewer add notes and export the review notes.

The exact contract wording stays visible in the document. The AI output helps the reviewer decide where to start.

## Architecture and model pipeline

Most of the document handling happens in the browser.

The PDF is loaded with PDF.js. Text is extracted with its page and screen position so that model findings can later be connected back to the right place in the document. PDFs, reviews, and notes are stored locally in IndexedDB for this prototype.

The browser sends extracted text to a TanStack server function. The server function calls the OpenAI Responses API without exposing the API key to the browser.

```mermaid
flowchart LR
    subgraph INGEST["1 · Prepare"]
        direction TB
        A(["Upload PDF"]) --> B["PDF.js extracts text"]
        B --> C["Page-aware text chunks"]
    end

    subgraph ANALYZE["2 · Analyse"]
        direction TB
        D["GPT-5.6 Luna<br/>classify every segment"] --> E["Keep likely review candidates"]
        E --> F["GPT-5.6 Terra<br/>merge and summarise"]
        F --> G["Validate findings<br/>against source text"]
    end

    subgraph REVIEW["3 · Review"]
        direction TB
        H["Amber highlights<br/>direct attention"]
        I["Grey boilerplate<br/>still recoverable"]
        H --> J["Click through findings"]
        I --> J
        J --> K["Add notes or export<br/>notes page"]
    end

    C --> D
    G --> H
    G --> I

    classDef input fill:#eaf5ff,stroke:#6ca6d8,color:#102a43;
    classDef ai fill:#fff4dc,stroke:#d29b32,color:#3d2b0b;
    classDef amber fill:#fff1bd,stroke:#d49319,color:#4a3200;
    classDef muted fill:#eef0f2,stroke:#89919b,color:#28323c;
    classDef action fill:#e9f7ef,stroke:#65a87b,color:#173524;

    class A,B,C input;
    class D,E,F,G ai;
    class H amber;
    class I muted;
    class J action;
    class K action;

    style INGEST fill:#f7fbff,stroke:#9fc7e6,stroke-width:1px
    style ANALYZE fill:#fffbf2,stroke:#e0bd73,stroke-width:1px
    style REVIEW fill:#f8faf9,stroke:#a9cdb5,stroke-width:1px
```

### First pass

The first pass uses [GPT-5.6 Luna](https://developers.openai.com/api/docs/models/gpt-5.6-luna) (`gpt-5.6-luna`).

Its job is deliberately limited. It classifies every supplied text segment exactly once:

- `ignore`: likely familiar boilerplate
- `look`: unusual, deal-specific, uncertain, or not confidently boilerplate

The first pass does not create polished summaries or recommendations. If the model is uncertain, the instructions tell it to return `look`.

Longer documents are split into chunks, and those chunks can be analysed in parallel.

### Second pass

The second pass uses [GPT-5.6 Terra](https://developers.openai.com/api/docs/models/gpt-5.6-terra) (`gpt-5.6-terra`).

It only receives the candidates from the first pass, together with their source text. Its job is to:

- merge candidates that belong to the same clause
- discard unsupported or ordinary boilerplate candidates
- create a short title and summary
- keep the final list small enough to be useful

The second pass is not asked to say whether a clause is acceptable or what should be changed.

### Validation

The model responses use strict JSON schemas. The application also checks that:

- every segment was classified exactly once in the first pass
- final findings only refer to valid candidate segments
- findings do not contain duplicate or invented segment IDs
- summaries stay within a fixed length
- highlighted quotations are reconstructed from the original extracted text

This keeps the output predictable and ties the model back to the document it was given.

## Security and privacy considerations

This is a prototype for trusted test documents, not production legal software.

The raw PDF is processed and stored locally in the browser. The model request sends extracted text and segment identifiers rather than the PDF binary itself. The API key is read by the server-side function, and requests use `store: false`.

The model is not given tools, access to other documents, or permission to take external actions.

There is an important limitation: prompt-injection protections are not implemented yet. A PDF can contain hidden text or instructions designed to manipulate a model. Because of that, the current build should not be used with untrusted or sensitive contracts.

Before using a system like this in production, I would add:

- PDF validation and file/page limits
- deterministic and model-based prompt-injection checks
- a policy gate that fails closed when checks fail
- evidence verification for every finding
- strict output escaping
- authentication and access controls
- retention and logging policies suitable for legal documents
- adversarial testing against hidden, encoded, multilingual, and split-page attacks

The current security assumptions and planned controls are documented in [`security.md`](security.md).

## Local setup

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

## Evaluation plan

I would evaluate this by measuring whether it helps a reviewer work faster without missing important clauses.

The first step would be to create a representative set of contracts and have an experienced reviewer label the passages that genuinely deserve attention. The labels should focus on the location and meaning of the passage, rather than asking the reviewer to agree with an AI-generated legal conclusion.

The main measures would be:

- recall of important passages
- false-negative rate, especially important clauses that were missed
- precision of highlighted passages
- how much of the document can be safely de-emphasised
- time taken to find the first important clause
- total review time
- whether summaries are faithful to the source text
- latency and model cost per document

I would compare three versions:

1. normal manual review
2. AI-assisted review using the first-pass classifier
3. AI-assisted review using the full two-pass pipeline

The most important result would not be whether the model writes an impressive summary. It would be whether reviewers find the clauses they care about more quickly and still feel confident that they have not missed something important.

I would also include adversarial documents and test cases where the correct result is to flag uncertainty rather than confidently classify text as boilerplate.

## Known limitations

- This is a prototype and is not safe for untrusted or sensitive contracts.
- Prompt-injection controls are not implemented.
- The tool does not provide legal advice, approve wording, answer questions, or suggest amendments.
- It only has access to the document itself, not related emails, deal context, playbooks, or prior negotiations.
- Image-only or scanned PDFs may not produce usable text because there is no OCR workflow yet.
- Documents have a fixed size limit before analysis.
- The model may still miss important passages or highlight ordinary wording.
- Findings should always be checked against the original document.
- Browser-local storage is useful for a prototype but is not a replacement for production document management, access control, or audit history.
- Human judgement remains part of the workflow.

## Demo

- Local demo: [http://localhost:3000/demo](http://localhost:3000/demo)
- Source code: [GitHub repository](https://github.com/juleshall4/portswigger-task)
- Hosted demo: add deployed URL here

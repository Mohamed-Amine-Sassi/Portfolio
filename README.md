# Portfolio of Mohamed Amine Sassi

LangGraph graphs shown as ceramic marble runs, and a chatbot that checks its own answers.

- **Page:** Astro and TypeScript. All text is static HTML, readable without JavaScript or WebGL.
- **3D:** Three.js with React Three Fiber. Light is baked offline (`scripts/bake`), scroll is driven by GSAP ScrollTrigger and Lenis.
- **Chatbot:** Python and LangGraph (`agent/`), with models on Groq. Retrieve, GradeDocuments, RewriteQuery, Generate,
  GradeAnswer, NoAnswer. Its knowledge is the same `content/` folder the page is built from, embedded with MiniLM when the server starts.

## Run it

```bash
npm install
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
cp .env.example .env    # then fill it in
npm run dev             # http://localhost:4321
```

The page works without `.env`. Only the chatbot needs it.

## Change it

| To change | Edit | Then run, with `npm run dev` open |
|---|---|---|
| A project | `content/projects/` | `npm run answers` |
| Your motto, status or the first machine's labels | `content/profile/profile.yaml` | `npm run answers` |
| The course or the timeline | `content/teaching/`, `content/timeline/` | `npm run bake`, `npm run posters`, `npm run answers` |
| A project's case study page | `case` in its `content/projects/` file | `npm run answers` |
| The CV | `scripts/cv.html` | `npm run cv` |
| Other chatbot facts | `content/agent/agent.yaml` | `npm run answers` |

`npm run answers` records the suggested questions again. Without it the site still works, but they are answered live.

`npm test` runs the chatbot tests (with a fake LLM) and the browser tests, which need Google Chrome.

# Architecture as it is

Solid arrows were executed. Dotted arrows are proposed and do not exist.

```mermaid
flowchart TD
  subgraph guided["apps/guided, one page"]
    BLUE[Blue pages and audio] --> SIM[Simulation]
    SIM --> SPINE[SPINE form]
    SPINE --> KIT[Kimi report]
    SIM --> KIT
    RUN[Run review] --> KIT
    KIT --> PDF[PDF]
  end
  subgraph dual["apps/dual_review"]
    PY[Cues and Relations] --> DB[(SQLite)]
    AI[AI reader, key needed] --> DB
    DB --> RULE[Human rulings]
  end
  subgraph loops["apps/review_loops"]
    MARK[Hand-marked arguments] --> Q[13 questions each] --> JOINT[Combined review]
  end
  PIPE[Pipeline] -->|orbits.record.v1| RUN
  PIPE --> RF[Record Foundation]
  PIPE --> WB[Workbench blue]
  PIPE --> VAR[variants graph]
  TRAIL[Atlas change trail] --> AR[atlas_review.py]
  SPINE -.-> MARK
  SPINE -.-> PY
  RULE -.-> KIT
  JOINT -.-> KIT
  KIT -.-> TRAIL
```

The Research Studio is written to export the same `orbits.record.v1`. That was not executed, because it needs a paid AI run. The Atlas trail to `atlas_review.py` link was exercised only by its unit tests.

## Your intended chain, link by link

| Link | State |
|---|---|
| Blue pages to audio and simulation | exists |
| Simulation to agents and operations | same screen; the matrix does not govern the story |
| Agents to argument identification | missing |
| Argument identification to word analysis | exists inside review_loops only |
| Word analysis to SPINE | inside review_loops, with different questions |
| SPINE to Python and AI | missing; dual_review starts from pasted text |
| Python and AI to comparison | exists in dual_review |
| Comparison to ORBITS check and assessment | human rulings only |
| Assessment to JSON | exists, a different format per tool |
| JSON to Kimi report | SPINE, simulation and run only |
| Report to Atlas | missing |

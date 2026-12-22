import { ArrowDown, ExternalLink } from "lucide-react";
import { ORBITS_META, STORY_HEIGHT, type OrbitsEvent } from "@contracts/orbits";

export function StoryChain({ events }: { events: OrbitsEvent[] }) {
  if (!events.length) return <p className="empty-state">No story chain was inferred from this source.</p>;
  return (
    <div className="story-chain">
      <p className="section-note">One event is one change of State. Alignment height means truth and life, never calm; gates are choices, not scores.</p>
      {events.map((event, index) => {
        const height = STORY_HEIGHT[event.state];
        return (
          <div className="story-item" key={event.id}>
            {index > 0 && <ArrowDown className="story-arrow" size={18} aria-hidden="true" />}
            <details className="story-event" open={index === 0}>
              <summary>
                <span className="story-id">{event.id}</span>
                <span className={`state-chip state-${event.state}`}>{event.state.replaceAll("_", " ")}</span>
                <span className="story-text">{event.text}</span>
                {event.gate && <span className="gate-label">{event.gate.replaceAll("_", " ")}</span>}
                {event.external && <span className="external-label"><ExternalLink size={13} /> external operator</span>}
                <span className="alignment-label">{height === null ? "GATE" : `ALIGNMENT ${height.toFixed(2)}`}</span>
              </summary>
              <div className="story-envelope">
                {ORBITS_META.map(({ key, name }) => (
                  <section key={key}>
                    <span><b>{key}</b>{name}</span>
                    <p>{event[key] || "Not supplied."}</p>
                  </section>
                ))}
              </div>
              <div className="story-meta">
                <span>From: {event.from.length ? event.from.join(" · ") : "origin"}</span>
                {event.affects.length > 0 && <span>Affects: {event.affects.join(" · ")}</span>}
              </div>
              {event.unsure && <p className="unsure-note">Unsure: {event.unsure}</p>}
            </details>
          </div>
        );
      })}
    </div>
  );
}

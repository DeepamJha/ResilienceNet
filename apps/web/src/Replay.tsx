import { useState } from "react";
import race from "../../../docs/evidence/race.json";
export function Replay() {
  const [index, setIndex] = useState(-1);
  const trial = race.trials[index];
  return (
    <section className="replay">
      <p className="eyebrow">Recorded trial · PostgreSQL 16</p>
      <h2>Can two engineers claim one incident?</h2>
      <p>
        Checkout latency high · P0
        <br />
        28 Dec 2026, 10:04 IST
      </p>
      <div className="grid grid-cols-5 gap-2">
        {race.trials[0].results.map(({ index: i }) => (
          <span key={i} className={trial?.owner === i ? "winner" : ""}>
            {trial ? trial.results[i].status : "R" + (i + 1)}
          </span>
        ))}
      </div>
      <p aria-live="polite">
        {trial
          ? "Trial " +
            trial.trial +
            " · Owner R" +
            (trial.owner + 1) +
            " confirmed in PostgreSQL · " +
            trial.conflicts +
            " conflicts"
          : "20 responders · One open incident"}
      </p>
      <button onClick={() => setIndex((index + 1) % race.trials.length)}>
        {trial ? "Next trial →" : "Replay race →"}
      </button>
    </section>
  );
}

import { useEffect, useState, type FormEvent } from "react";

export type AdminCall = (route: string, method?: string, body?: unknown) => Promise<Response>;
type DemoSlot = 1 | 2;
type DemoAction = "register" | "approve" | "reject";
type DemoStatus = "pending" | "confirmed" | "rejected";
type DemoRow = { slot: DemoSlot; game_id: string; status: DemoStatus };
type DemoResult = { rows: DemoRow[] };
const slots = [1, 2] as const;
const statusLabel: Record<DemoStatus, string> = {
  pending: "Awaiting review", confirmed: "Approved", rejected: "Rejected",
};

export default function DemoRegistrations({ call, games }: {
  call: AdminCall;
  games: { id: string; name: string }[];
}) {
  const [rows, setRows] = useState<DemoRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function showError(reason: unknown) {
    setError(reason instanceof Error ? reason.message : "The demo could not be loaded.");
  }

  useEffect(() => {
    let active = true;
    call("demo").then(response => response.json() as Promise<DemoResult>).then(result => {
      if (active) setRows(result.rows);
    }).catch(reason => { if (active) showError(reason); });
    return () => { active = false; };
  }, [call]);

  async function update(action?: DemoAction, slot?: DemoSlot, gameId?: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = action
        ? await call("demo", "POST", { action, slot, game_id: gameId })
        : await call("demo");
      const result = await response.json() as DemoResult;
      setRows(result.rows);
      if (slot) {
        const row = result.rows.find(item => item.slot === slot);
        if (row) setMessage(`Demo Player ${slot}: ${statusLabel[row.status]}.`);
      }
    } catch (reason) {
      showError(reason);
    } finally {
      setBusy(false);
    }
  }

  function register(event: FormEvent<HTMLFormElement>, slot: DemoSlot) {
    event.preventDefault();
    const gameId = new FormData(event.currentTarget).get("game_id");
    if (typeof gameId === "string" && gameId) void update("register", slot, gameId);
  }

  return <section aria-labelledby="demo-heading">
    <div className="row between">
      <h2 id="demo-heading">Demo registration test</h2>
      <button type="button" className="secondary" disabled={busy || (rows === null && !error)} onClick={() => void update()}>Refresh demo results</button>
    </div>
    <p className="review-guidance">These two shared demo slots use fictional players. No payment, receipt, or player details are needed. Demo results do not affect public registration or game capacity.</p>
    {error && <p role="alert">{error}</p>}
    <p role="status">{message || (rows === null && !error ? "Loading demo entries…" : "")}</p>
    {rows && <div className="demo-grid">
      {slots.map(slot => {
        const row = rows.find(item => item.slot === slot);
        return <article className="panel" key={slot} aria-labelledby={`demo-slot-${slot}`}>
          <h3 id={`demo-slot-${slot}`}>Demo Player {slot}</h3>
          {row ? <>
            <p>Game: {games.find(game => game.id === row.game_id)?.name ?? "Selected game"}</p>
            <p><span className={`status-pill status-${row.status}`}>{statusLabel[row.status]}</span></p>
            {row.status === "pending" && <div className="row">
              <button type="button" disabled={busy} onClick={() => void update("approve", slot)}>Approve Demo Player {slot}</button>
              <button type="button" className="secondary" disabled={busy} onClick={() => void update("reject", slot)}>Reject Demo Player {slot}</button>
            </div>}
          </> : <form onSubmit={event => register(event, slot)}>
            <label>Game for Demo Player {slot}
              <select name="game_id" required defaultValue={games[slot - 1]?.id ?? games[0]?.id ?? ""} disabled={busy}>
                {games.map(game => <option key={game.id} value={game.id}>{game.name}</option>)}
              </select>
            </label>
            <button disabled={busy || !games.length}>Register Demo Player {slot}</button>
          </form>}
        </article>;
      })}
    </div>}
  </section>;
}

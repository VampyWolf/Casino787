// Peer-to-Peer: Der Browser des Gastgebers ist der Server, die anderen verbinden sich mit ihm.
import { Peer, type DataConnection } from "peerjs";
import type { MoveMessage, Position, Room } from "../../../shared/world.ts";
import type { Guests, Mix } from "../../../shared/bar.ts";
import type { Character } from "../../../shared/characters.ts";
import type { ArtifactId, ChestId } from "../../../shared/artifacts.ts";
import type { DailyResult } from "../../../shared/daily.ts";
import type { Duel, DuelAction } from "../../../shared/duel.ts";
import type { Placed } from "../../../shared/roulette.ts";
import type { PokerAction } from "./lobby.ts";
import type { SkillId } from "../../../shared/slots.ts";
import { createLobby, type Players, type SpinResult, type TableAction } from "./lobby.ts";
import { browserStore, claimOwn, loadOwn, playerKey, progressOf, storeOwn } from "./save.ts";

type ToHost = { type: "join"; name: string; character: Character; key: string; save?: unknown } | ({ type: "move" } & MoveMessage) | { type: "spin"; bet: number } | { type: "shift" } | { type: "endShift" } | ({ type: "mix" } & Mix) | { type: "serve"; seat: number } | { type: "buy"; skill: SkillId } | { type: "tune"; skill: SkillId; level: number } | { type: "unlock"; room: Room } | { type: "chest"; chest: ChestId } | { type: "wear"; artifact: ArtifactId; on: boolean } | { type: "table"; action: TableAction; bet?: number } | { type: "roulette"; bets: Placed[] } | ({ type: "poker" } & PokerAction) | { type: "auto"; on: boolean } | { type: "duel"; action: DuelAction } | { type: "chat"; text: string } | { type: "daily" } | { type: "ping" };
type ToGuest =
  | { type: "state"; players: Players; guests: Guests; duel: Duel }
  | ({ type: "correct" } & Position)
  | { type: "spin"; result: SpinResult }
  | { type: "found"; artifact?: ArtifactId }
  | { type: "daily"; result?: DailyResult }
  | { type: "full" }
  | { type: "ping" };

export interface Events {
  state: (players: Players, guests: Guests, duel: Duel) => void;
  correct: (position: Position) => void;
  spin: (result: SpinResult) => void;
  found: (artifact?: ArtifactId) => void;
  daily: (result?: DailyResult) => void;
  closed: (reason: string) => void;
}

export interface Session {
  selfId: string;
  /** Kennung des Raums, sie steht im Einladungslink. */
  roomId: string;
  isHost: boolean;
  move: (message: MoveMessage) => void;
  spin: (bet: number) => void;
  startShift: () => void;
  mix: (mix: Mix) => void;
  serve: (seat: number) => void;
  endShift: () => void;
  buy: (skill: SkillId) => void;
  tune: (skill: SkillId, level: number) => void;
  unlock: (room: Room) => void;
  openChest: (chest: ChestId) => void;
  table: (action: TableAction, bet?: number) => void;
  roulette: (bets: Placed[]) => void;
  poker: (action: PokerAction) => void;
  auto: (on: boolean) => void;
  duel: (action: DuelAction) => void;
  wear: (artifact: ArtifactId, on: boolean) => void;
  chat: (text: string) => void;
  daily: () => void;
  close: () => void;
}

const PING_MS = 2000;
const TIMEOUT_MS = 15000;

/** Meldet sich beim öffentlichen Vermittlungsdienst an, der die Browser zusammenbringt. */
function openPeer() {
  return new Promise<Peer>((resolve, reject) => {
    const peer = new Peer();
    const timer = setTimeout(() => fail(), TIMEOUT_MS);
    const fail = () => {
      clearTimeout(timer);
      peer.destroy();
      reject(new Error("Der Vermittlungsdienst ist nicht erreichbar."));
    };
    peer.once("error", fail);
    peer.once("open", () => {
      clearTimeout(timer);
      peer.off("error", fail);
      // Bestehende Verbindungen laufen weiter; neu anmelden, damit der Link gültig bleibt.
      peer.on("disconnected", () => setTimeout(() => !peer.destroyed && peer.reconnect(), 2000));
      peer.on("error", (error) => console.warn(error));
      resolve(peer);
    });
  });
}

/** Hält den eigenen Stand auf diesem Gerät aktuell, sofern dieser Tab ihn führen darf. */
async function ownProgress() {
  const mine = await claimOwn();
  let latest: { id: string; players: Players; duel: Duel } | undefined;
  const write = (leaving: boolean) => {
    const player = latest?.players[latest.id];
    if (mine && player) storeOwn(progressOf(latest!.id, player, latest!.duel, leaving));
  };
  // Wer selbst geht, während er im Topf liegt, verliert den Einsatz. Bricht nur die Verbindung ab, nicht.
  const leave = () => write(true);
  addEventListener("pagehide", leave);
  return {
    saved: mine ? loadOwn() : undefined,
    keep(id: string, players: Players, duel: Duel) {
      latest = { id, players, duel };
      write(false);
    },
    stop: () => removeEventListener("pagehide", leave),
  };
}

export async function hostSession(name: string, character: Character, events: Events): Promise<Session> {
  const peer = await openPeer();
  // Im lokalen Entwicklungsserver zum Testen mit viel Guthaben, veröffentlicht nicht.
  const lobby = createLobby(undefined, undefined, browserStore(), import.meta.env.DEV ? 100_000_000 : 0);
  const guests = new Map<string, { connection: DataConnection; seen: number }>();
  const send = (connection: DataConnection, message: ToGuest) => connection.open && connection.send(message);
  const publish = () => {
    lobby.persist();
    for (const { connection } of guests.values()) send(connection, { type: "state", players: lobby.players, guests: lobby.guests, duel: lobby.duel });
    own.keep(peer.id, lobby.players, lobby.duel);
    events.state(lobby.players, lobby.guests, lobby.duel);
  };
  const drop = (id: string) => {
    const guest = guests.get(id);
    if (!guest) return;
    guests.delete(id);
    lobby.remove(id);
    guest.connection.close();
    publish();
  };

  peer.on("connection", (connection) => {
    const id = connection.peer;
    connection.on("data", (data) => {
      const message = data as ToHost;
      if (message?.type === "join") {
        if (!lobby.join(id, message.name, message.character, message.key, message.save)) return void send(connection, { type: "full" });
        guests.set(id, { connection, seen: Date.now() });
        return publish();
      }
      const guest = guests.get(id);
      if (!guest) return;
      guest.seen = Date.now();
      if (message?.type === "spin") {
        // Erst das Ergebnis, dann der neue Kontostand: sonst verrät die Anzeige den Gewinn vorab.
        send(connection, { type: "spin", result: lobby.spin(id, message.bet) });
        return publish();
      }
      if (message?.type === "chest") {
        send(connection, { type: "found", artifact: lobby.buyChest(id, message.chest) });
        return publish();
      }
      if (message?.type === "wear") {
        lobby.wear(id, message.artifact, message.on === true);
        return publish();
      }
      if (message?.type === "chat") {
        if (lobby.chat(id, message.text)) publish();
        return;
      }
      if (message?.type === "daily") {
        // Erst das Ergebnis, dann der neue Kontostand, wie beim Drehen.
        send(connection, { type: "daily", result: lobby.claimDaily(id) });
        return publish();
      }
      if (message?.type === "table") {
        lobby.table(id, message.action, message.bet);
        return publish();
      }
      if (message?.type === "roulette") {
        lobby.roulette(id, message.bets);
        return publish();
      }
      if (message?.type === "poker") {
        const { type: _type, ...action } = message;
        lobby.poker(id, action as PokerAction);
        return publish();
      }
      if (message?.type === "auto") {
        lobby.setAuto(id, message.on === true);
        return publish();
      }
      if (message?.type === "duel") {
        lobby.playDuel(id, message.action);
        return publish();
      }
      if (message?.type === "unlock") {
        lobby.unlock(id, message.room);
        return publish();
      }
      if (message?.type === "tune") {
        lobby.tune(id, message.skill, message.level);
        return publish();
      }
      if (message?.type === "buy") {
        lobby.buy(id, message.skill);
        return publish();
      }
      if (message?.type === "shift") {
        lobby.startShift(id);
        return publish();
      }
      if (message?.type === "mix") {
        lobby.mix(id, message);
        return publish();
      }
      if (message?.type === "serve") {
        lobby.serve(id, message.seat);
        return publish();
      }
      if (message?.type === "endShift") {
        lobby.endShift(id);
        return publish();
      }
      if (message?.type !== "move") return;
      if (lobby.move(id, message)) publish();
      else send(connection, { type: "correct", x: lobby.players[id].x, z: lobby.players[id].z });
    });
    connection.on("close", () => drop(id));
  });

  // Neue Gäste kommen auch, wenn gerade niemand etwas tut.
  const clock = setInterval(() => lobby.tick() && publish(), 1000);

  // Ein geschlossener Tab meldet sich nicht immer ab, deshalb zusätzlich Lebenszeichen.
  const timer = setInterval(() => {
    for (const [id, guest] of guests) {
      if (Date.now() - guest.seen > TIMEOUT_MS) drop(id);
      else send(guest.connection, { type: "ping" });
    }
  }, PING_MS);

  const own = await ownProgress();
  lobby.join(peer.id, name, character, playerKey(), own.saved);
  // Erst nach der Rückgabe melden, damit der Aufrufer die Sitzung schon kennt.
  queueMicrotask(publish);

  return {
    selfId: peer.id,
    roomId: peer.id,
    isHost: true,
    move: (message) => {
      if (lobby.move(peer.id, message)) publish();
      else events.correct(lobby.players[peer.id]);
    },
    spin: (bet) => {
      events.spin(lobby.spin(peer.id, bet));
      publish();
    },
    buy: (skill) => {
      lobby.buy(peer.id, skill);
      publish();
    },
    tune: (skill, level) => {
      lobby.tune(peer.id, skill, level);
      publish();
    },
    unlock: (room) => {
      lobby.unlock(peer.id, room);
      publish();
    },
    openChest: (chest) => {
      events.found(lobby.buyChest(peer.id, chest));
      publish();
    },
    wear: (artifact, on) => {
      lobby.wear(peer.id, artifact, on);
      publish();
    },
    chat: (text) => {
      if (lobby.chat(peer.id, text)) publish();
    },
    daily: () => {
      events.daily(lobby.claimDaily(peer.id));
      publish();
    },
    table: (action, bet) => {
      lobby.table(peer.id, action, bet);
      publish();
    },
    roulette: (bets) => {
      lobby.roulette(peer.id, bets);
      publish();
    },
    poker: (action) => {
      lobby.poker(peer.id, action);
      publish();
    },
    auto: (on) => {
      lobby.setAuto(peer.id, on);
      publish();
    },
    duel: (action) => {
      lobby.playDuel(peer.id, action);
      publish();
    },
    startShift: () => {
      lobby.startShift(peer.id);
      publish();
    },
    mix: (mix) => {
      lobby.mix(peer.id, mix);
      publish();
    },
    serve: (seat) => {
      lobby.serve(peer.id, seat);
      publish();
    },
    endShift: () => {
      lobby.endShift(peer.id);
      publish();
    },
    close: () => {
      clearInterval(timer);
      clearInterval(clock);
      peer.destroy();
    },
  };
}

export async function joinSession(roomId: string, name: string, character: Character, events: Events): Promise<Session> {
  const peer = await openPeer();
  const own = await ownProgress();
  const connection = peer.connect(roomId, { reliable: true });
  const send = (message: ToHost) => connection.open && connection.send(message);

  return new Promise((resolve, reject) => {
    let joined = false;
    let ended = false;
    let seen = Date.now();

    const end = (reason: string) => {
      if (ended) return;
      ended = true;
      clearInterval(timer);
      peer.destroy();
      if (joined) events.closed(reason);
      else reject(new Error(reason));
    };
    const session: Session = {
      selfId: peer.id,
      roomId,
      isHost: false,
      move: (message) => send({ type: "move", ...message }),
      spin: (bet) => send({ type: "spin", bet }),
      startShift: () => send({ type: "shift" }),
      mix: (mix) => send({ type: "mix", ...mix }),
      serve: (seat) => send({ type: "serve", seat }),
      endShift: () => send({ type: "endShift" }),
      buy: (skill) => send({ type: "buy", skill }),
      tune: (skill, level) => send({ type: "tune", skill, level }),
      unlock: (room) => send({ type: "unlock", room }),
      openChest: (chest) => send({ type: "chest", chest }),
      table: (action, bet) => send({ type: "table", action, bet }),
      roulette: (bets) => send({ type: "roulette", bets }),
      poker: (action) => send({ type: "poker", ...action }),
      auto: (on) => send({ type: "auto", on }),
      duel: (action) => send({ type: "duel", action }),
      wear: (artifact, on) => send({ type: "wear", artifact, on }),
      chat: (text) => send({ type: "chat", text }),
      daily: () => send({ type: "daily" }),
      close: () => {
        ended = true;
        clearInterval(timer);
        peer.destroy();
      },
    };

    const timer = setInterval(() => {
      if (Date.now() - seen > TIMEOUT_MS) {
        end(joined ? "Verbindung zum Gastgeber verloren." : "Der Gastgeber antwortet nicht.");
      } else send({ type: "ping" });
    }, PING_MS);

    peer.on("error", (error) => {
      if (error.type === "peer-unavailable") end("Dieses Casino ist nicht geöffnet. Frag nach einem neuen Link.");
    });
    connection.on("open", () => send({ type: "join", name, character, key: playerKey(), save: own.saved }));
    connection.on("close", () => end("Der Gastgeber hat das Casino geschlossen."));
    connection.on("data", (data) => {
      const message = data as ToGuest;
      seen = Date.now();
      if (message.type === "full") end("Das Casino ist voll.");
      if (message.type === "correct") events.correct(message);
      if (message.type === "spin") events.spin(message.result);
      if (message.type === "found") events.found(message.artifact);
      if (message.type === "daily") events.daily(message.result);
      if (message.type !== "state") return;
      own.keep(peer.id, message.players, message.duel);
      events.state(message.players, message.guests, message.duel);
      if (!joined) {
        joined = true;
        resolve(session);
      }
    });
  });
}

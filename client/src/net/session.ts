// Peer-to-Peer: Der Browser des Gastgebers ist der Server, die anderen verbinden sich mit ihm.
import { Peer, type DataConnection } from "peerjs";
import type { MoveMessage, Position } from "../../../shared/world.ts";
import type { Guests, Mix } from "../../../shared/bar.ts";
import type { Character } from "../../../shared/characters.ts";
import type { SkillId } from "../../../shared/slots.ts";
import { createLobby, type Players, type SpinResult } from "./lobby.ts";

type ToHost = { type: "join"; name: string; character: Character } | ({ type: "move" } & MoveMessage) | { type: "spin"; bet: number } | { type: "shift" } | { type: "endShift" } | ({ type: "mix" } & Mix) | { type: "serve"; seat: number } | { type: "buy"; skill: SkillId } | { type: "ping" };
type ToGuest =
  | { type: "state"; players: Players; guests: Guests }
  | ({ type: "correct" } & Position)
  | { type: "spin"; result: SpinResult }
  | { type: "full" }
  | { type: "ping" };

export interface Events {
  state: (players: Players, guests: Guests) => void;
  correct: (position: Position) => void;
  spin: (result: SpinResult) => void;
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

export async function hostSession(name: string, character: Character, events: Events): Promise<Session> {
  const peer = await openPeer();
  const lobby = createLobby();
  const guests = new Map<string, { connection: DataConnection; seen: number }>();
  const send = (connection: DataConnection, message: ToGuest) => connection.open && connection.send(message);
  const publish = () => {
    for (const { connection } of guests.values()) send(connection, { type: "state", players: lobby.players, guests: lobby.guests });
    events.state(lobby.players, lobby.guests);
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
        if (!lobby.join(id, message.name, message.character)) return void send(connection, { type: "full" });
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

  lobby.join(peer.id, name, character);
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
    connection.on("open", () => send({ type: "join", name, character }));
    connection.on("close", () => end("Der Gastgeber hat das Casino geschlossen."));
    connection.on("data", (data) => {
      const message = data as ToGuest;
      seen = Date.now();
      if (message.type === "full") end("Das Casino ist voll.");
      if (message.type === "correct") events.correct(message);
      if (message.type === "spin") events.spin(message.result);
      if (message.type !== "state") return;
      events.state(message.players, message.guests);
      if (!joined) {
        joined = true;
        resolve(session);
      }
    });
  });
}

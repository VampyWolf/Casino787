import assert from "node:assert/strict";
import test from "node:test";
import { cleanSource, pixelUrl, referrerHost } from "../client/src/stats.ts";

test("Zählpixel: Adresse, Ereignis und Verweis", () => {
  const url = new URL(pixelUrl("https://casino.goatcounter.com", "/", "example.com", false));
  assert.equal(url.origin + url.pathname, "https://casino.goatcounter.com/count");
  assert.equal(url.searchParams.get("p"), "/");
  assert.equal(url.searchParams.get("r"), "example.com");
  assert.equal(url.searchParams.get("e"), null);
  const event = new URL(pixelUrl("https://casino.goatcounter.com/", "raum-blackjack", "", true));
  assert.equal(event.searchParams.get("e"), "true");
  assert.equal(event.searchParams.get("r"), null);
  assert.equal(event.searchParams.get("p"), "raum-blackjack", "Ereignisnamen beginnen nicht mit /");
});

test("Es geht nur der Domainname des Verweises raus, nie Pfad oder Abfrage", () => {
  assert.equal(referrerHost("https://www.example.com/pfad?geheim=1", "vampywolf.github.io"), "example.com");
  assert.equal(referrerHost("https://vampywolf.github.io/Casino787/", "vampywolf.github.io"), "");
  assert.equal(referrerHost("", "vampywolf.github.io"), "");
});

test("Kampagnenkennung: nur harmlose Zeichen", () => {
  assert.equal(cleanSource("WhatsApp"), "whatsapp");
  assert.equal(cleanSource("<script>"), "");
  assert.equal(cleanSource(null), "");
});

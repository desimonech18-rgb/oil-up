'use strict';
// Erinnerungen ("Zu erledigen") für die Kasse.
// Berechnet aus dem DEP, was der Unternehmer noch tun muss: Startbeleg und
// Jahresbeleg prüfen, Ausfall melden, Daten sichern.
// Bestätigungen ("erledigt") werden in kasse-daten/aufgaben.json gespeichert –
// das DEP selbst wird dabei NIE verändert.
//
// Fristen, die nicht sicher geklärt sind, werden im Text als "unsicher" markiert.

const fs = require('node:fs');
const path = require('node:path');
const R = require('./rksv');
const { sicherungsStand } = require('./sicherung');

const AUSFALL_MELDEN_STUNDEN = 48;
const START_PRUEF_TAGE = 7;

function datei(ordner) { return path.join(ordner, 'aufgaben.json'); }

function erledigtListe(ordner) {
  const p = datei(ordner);
  if (!fs.existsSync(p)) return {};
  try { return JSON.parse(fs.readFileSync(p, 'utf8')).erledigt || {}; } catch { return {}; }
}

// Zeitstempel der Kasse ("2026-12-16T10:00:00", Ortszeit Wien) -> Millisekunden.
// Beide Seiten werden gleich gelesen, daher stimmt die Differenz (bis auf Zeitumstellung).
function ms(zeit) { return Date.parse(zeit + 'Z'); }

function datumDE(zeit) {
  const [j, m, t] = zeit.slice(0, 10).split('-');
  return `${t}.${m}.${j}`;
}

/** Ausfall-Phasen: [{ von, bis|null, ersterNr }] */
function ausfallPhasen(eintraege) {
  const phasen = [];
  let offen = null;
  for (const e of eintraege) {
    if (e.ausgefallen && !offen) { offen = { von: e.zeit, bis: null, ersterNr: e.nr }; phasen.push(offen); }
    if (e.typ === 'sammel' && !e.ausgefallen && offen) { offen.bis = e.zeit; offen = null; }
  }
  return phasen;
}

function aufgaben(kasse, { jetzt = new Date(), test = false } = {}) {
  const ordner = kasse.ordner;
  const erledigt = erledigtListe(ordner);
  const jetztZeit = R.zeitstempel(jetzt, kasse.zeitzone);
  const liste = [];
  const testZusatz = test ? ' (Testmodus: nur zum Üben, die BMF-App erkennt Testbelege nicht)' : '';
  const add = (a) => { if (!a.bestaetigbar || !erledigt[a.id]) liste.push(a); };

  // 1) Startbeleg prüfen
  const start = kasse.eintraege.find((e) => e.typ === 'start');
  if (start) {
    const tage = Math.floor((ms(jetztZeit) - ms(start.zeit)) / 86400000);
    add({
      id: `pruefen-start-${start.nr}`, beleg: start.nr, bestaetigbar: true,
      stufe: tage >= START_PRUEF_TAGE ? 'pflicht' : 'erinnern',
      titel: 'Startbeleg prüfen',
      text: `Den Startbeleg vom ${datumDE(start.zeit)} mit der BMF-Belegcheck-App scannen. Frist: innerhalb einer Woche (genauer Fristbeginn unsicher – Frage an die Steuerberatung).${testZusatz}`,
    });
  }

  // 2) Jahresbelege ausdrucken, aufbewahren, prüfen
  for (const j of kasse.eintraege.filter((e) => e.typ === 'jahr')) {
    const jahr = (j.fuerMonat || j.zeit).slice(0, 4);
    add({
      id: `pruefen-jahr-${j.nr}`, beleg: j.nr, bestaetigbar: true, stufe: 'pflicht',
      titel: `Jahresbeleg ${jahr} prüfen`,
      text: `Den Jahresbeleg ${jahr} ausdrucken, aufbewahren (7 Jahre) und mit der BMF-Belegcheck-App scannen. Frist: unsicher – Frage an die Steuerberatung.${testZusatz}`,
    });
  }
  if (kasse.jahresbelegOffen) {
    add({
      id: `jahr-offen-${kasse.jahresbelegOffen}`, bestaetigbar: false, stufe: 'pflicht',
      titel: 'Jahresbeleg noch nicht erstellt',
      text: 'Der Jahresbeleg muss signiert sein, die Signatur geht gerade nicht. Er wird automatisch nachgeholt, sobald sie wieder funktioniert. Bitte Signatur-Stick/Karte prüfen.',
    });
  }

  // 3) Ausfall der Signatur: über 48 Stunden beim Finanzamt melden (Beginn und Ende)
  for (const p of ausfallPhasen(kasse.eintraege)) {
    const bis = p.bis || jetztZeit;
    const stunden = (ms(bis) - ms(p.von)) / 3600000;
    if (stunden >= AUSFALL_MELDEN_STUNDEN) {
      add({
        id: `ausfall-beginn-${p.ersterNr}`, bestaetigbar: true, stufe: 'pflicht',
        titel: 'Ausfall der Signatur melden',
        text: `Die Signatur ist seit ${datumDE(p.von)} ausgefallen (über 48 Stunden). Ausfall in FinanzOnline melden (ohne Verzögerung, in der Regel innerhalb einer Woche).`,
      });
      if (p.bis) {
        add({
          id: `ausfall-ende-${p.ersterNr}`, bestaetigbar: true, stufe: 'pflicht',
          titel: 'Ende des Ausfalls melden',
          text: `Die Signatur geht seit ${datumDE(p.bis)} wieder. Das Ende des Ausfalls in FinanzOnline melden.`,
        });
      }
    } else if (!p.bis) {
      add({
        id: `ausfall-laeuft-${p.ersterNr}`, bestaetigbar: false, stufe: 'erinnern',
        titel: 'Signatur ausgefallen',
        text: `Seit ${datumDE(p.von)} ${p.von.slice(11, 16)} Uhr wird ohne Signatur verkauft. Der Sammelbeleg kommt automatisch, sobald sie wieder geht. Dauert es über 48 Stunden, muss der Ausfall gemeldet werden.`,
      });
    }
  }

  // 4) Datensicherung (DEP) auf USB-Stick
  if (start) {
    const s = sicherungsStand(ordner, jetzt);
    if (s.stufe !== 'ok') {
      add({
        id: 'sicherung', bestaetigbar: false,
        stufe: s.stufe === 'pflicht-ueberschritten' ? 'pflicht' : 'erinnern',
        titel: 'Daten auf USB-Stick sichern',
        text: s.tage == null
          ? 'Es gibt noch keine Sicherung. USB-Stick anstecken und hier auf „Jetzt sichern“ tippen.'
          : `Letzte Sicherung vor ${s.tage} Tagen. Vorgeschrieben ist mindestens vierteljährlich – USB-Stick anstecken und sichern.`,
      });
    }
  }

  const rang = { pflicht: 0, erinnern: 1, info: 2 };
  return liste.sort((a, b) => rang[a.stufe] - rang[b.stufe]);
}

/** Aufgabe als erledigt markieren (nur bestätigbare, aktuell offene Aufgaben). */
function erledige(kasse, id, { geraet = '', jetzt = new Date(), test = false } = {}) {
  const offen = aufgaben(kasse, { jetzt, test }).find((a) => a.id === id);
  if (!offen || !offen.bestaetigbar) return false;
  const p = datei(kasse.ordner);
  const erledigt = erledigtListe(kasse.ordner);
  erledigt[id] = { zeit: jetzt.toISOString(), geraet: String(geraet).slice(0, 40) };
  fs.writeFileSync(p, JSON.stringify({ erledigt }, null, 2));
  return true;
}

module.exports = { aufgaben, erledige, ausfallPhasen, AUSFALL_MELDEN_STUNDEN };

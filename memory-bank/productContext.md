# productContext.md

## Problem Statement
Physical drinking game card decks are easy to misplace, get ruined by spills on the party table, run out of fresh prompts quickly, and cannot support simultaneous hidden voting or live group reactions across ~10 friends on their own phones.

## Target Users
A close group of ~10 friends gathered at a party/drinking table using their personal smartphone browsers (iOS Safari, Android Chrome).

## User Pain Points
- Account registration or app downloads kill the momentum at a party table.
- Phone browser refreshes or brief Wi-Fi/4G drops lose game state if sessions are not persisted.
- Desktop-oriented web layouts overflow or have tiny tap targets on `375px`–`430px` phone screens.
- Unstructured drinking games lack easy tracking of active house rules, sip counts, and group cheers without someone manually keeping notes.

## How This Project Solves It
One host creates a room in a single tap and shares a 5-character code, invite link, or QR code. Guests open the public web link on their phones, enter only a nickname and avatar, and join immediately. An authoritative Node.js/WebSocket server keeps all 4 Vietnamese drinking games, pinned house rules, `"1-2-3 Zô!"` table cheers, moods, and sip counts synchronized in real time across every phone.

## User Experience Goals
- Under 15 seconds from opening the link or scanning the QR code to joining the party table.
- Comfortable single-handed thumb ergonomics (`>= 44x44px` touch targets, bottom `PartyDock`, mobile max-width shell).
- Zero countdown timers or forced turn timeouts so the group plays naturally at its own party pace.
- Resilient reconnect/rejoin (`localStorage` + `room:rejoin`) when a guest locks or refreshes their phone.

## Non-Goals (what we are NOT trying to do)
- Countdown clocks or timed turn pressure.
- Public matchmaking or discovering strangers' rooms.
- Persistent user profiles, social feeds across different nights, or external database storage.

---
*Last updated: 2026-12-14*

# The open lobby

Rooms are private until the host ticks "Show this room in the open lobby". Then anyone can join from a list, without a code.

- **Where:** the card room lists card games, each board game's page lists rooms for that game, and `/boards/` lists rooms for all the board games. `/poker/` and each game in it list the rooms for all the poker games. `/arcade/` lists the rooms of both its games, and Rowdy Blocks, Hold Till Dawn, The 2 A.M. Ghost, Sit. Stay. Hide. and The House Always Moves each list their own.
- **What is shown:** the host's name, the game, and how many players there are. Never a private room.
- **When:** only while the room can be joined. It leaves the list when it is full, has started, or the host's phone is asleep or offline, and comes back when that changes. Hold Till Dawn stays in the list during a game, because people can join in the middle, unless the host locks the room. So does The House Always Moves, as long as a computer has a seat to give up.
- The switch stays as the host left it, so after a card match the room is listed again once it is back in the lobby.

## Parts

| File | What it does |
| --- | --- |
| `site/assets/lobby.js` | The list, the host's switch, and their wording in every language |
| `card-server/rooms.mjs` | `list()` chooses the rooms, and `listSoon()` sends the list when it changes |

A page showing the list keeps a connection open and says `browse`. The server then sends the list again whenever it is different, at most four times a second. Going into a room stops it. At most 50 rooms are shown, newest first.

There are no accounts, so nothing stops a stranger choosing a rude name. In the card room the host can remove people, but someone removed from a public room can join it again. Making the room private stops that.

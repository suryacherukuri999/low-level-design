title: Design snakes and ladders
sum: A game of pure luck, and a question about clean parts: the board, the dice, the turn, and why a snake is also a ladder.
words: snakes and ladders board game dice players queue turn round robin three sixes random test strategy interface low level design
code: snl snl
---
Roll the dice, walk, climb a ladder, slide down a snake. There is nothing to decide in this game, so the design has to be about something else: **clean parts**. Two ideas make a strong answer: see what is really the same, and make luck testable.

> ex: The game box in the cupboard|In the box are a board, one die and some tokens. You can take the die of another game and still play. You can turn the board over and play the other side. The parts do not know each other. Only the **people at the table** know the rules: who is next, what a six means.

## Ask
**Interviewer:** "Design the game snakes and ladders."

::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} How big is the board? | "100 fields, but do not fix it." | size is a value
{good} How many players? | "Two or more." | a queue, not player 1 and player 2
{hot} Must I hit the last field exactly? | "Yes. If the roll is too big, stay." | one rule in the board
{hot} What does a six mean? | "Roll again. Three sixes: back to where the turn began." | a turn can have several rolls
{warm} Can a ladder end on a snake? | "No, forbid it." | check it when the board is made
{good} Two tokens on one field? | "Allowed, nothing happens." | no extra rule
::

## Name
Board, dice, player, game. But look at **snake** and **ladder**. Many people make two classes, `Snake` with head and tail, `Ladder` with bottom and top. What do they do? Both say: *who lands here, goes there*. The only difference is up or down.

::uml Two classes, or one table?
Snake:bad@0,0 | - head: int | - tail: int
Ladder:bad@0,0.9 | - bottom: int | - top: int
note N1@1.3,0.45 | same data, same behaviour
Board:ok@2.8,0.45 | - jumps: Map | 4 to 18, 17 to 5
N1 .. Snake
N1 .. Ladder
::

One table "from field → to field" is enough. Say it like this: "A snake and a ladder are both a jump. I keep one map." If the interviewer later wants a special sound for snakes, up or down can be calculated.

## Draw: the parts that do not know each other
::uml Step 1: board and dice
Board:hl@0,0.4 | - last: int | - jumps: Map | + move(from, roll): int | + isLast(field): boolean
interface Dice:new@1.8,0.4 | + roll(): int
RandomDice:new@3.4,0 | 1 to 6, by luck
FixedDice:new@3.4,1 | reads a list, | for tests
RandomDice ..|> Dice
FixedDice ..|> Dice
::

**Why is the dice an interface?** With real luck you cannot write a test: each run is different. If the dice comes from outside, a test hands in a dice with fixed numbers, "4, 6, 6, 6, 5". Then you know exactly what must happen. This is the most important sentence of this lesson.

## Draw: the turn
Whose turn is it? With two players you could switch. With any number of players a **queue** is simpler: take the first, let them play, put them at the end.

::cells The queue after each turn
row start: Anna:hot, Ben, Cara
row after turn 1: Ben:hot, Cara, Anna:ok
row after turn 2: Cara:hot, Anna, Ben:ok
row after turn 3: Anna:hot, Ben, Cara:ok
note: Red = plays next. Green = has just played and goes to the end.
::

::uml Step 2: the game
Game:new@0,0.4 | - queue: Deque | - over: boolean | + playTurn(): Turn
Player:new@1.6,1.4 | + name: String | - position: int
Board:dim@1.6,0 | + move(from, roll): int
interface Dice:dim@1.6,0.7 | + roll(): int
record Turn:new@3.2,0.4 | + player: String | + rolls: List | + from: int | + to: int | + won: boolean
Game *--> 1 Board
Game --> 1 Dice: rolls
Game *--> 2..* Player
Game ..> Turn: gives back
::

`playTurn` does not print anything. It gives back a **record** of what happened. The screen, a test or a log can use it. The rules stay free of `print`.

The one tricky part is the six. Draw it before you write it:

::activity One turn
s:start@0,0 | roll@1,0 | third six?:d@2.2,0 | back to the start field:bad@3.8,0
walk, then jump:hl@2.2,1 | six, and not won?:d@2.2,2 | next player:ok@3.8,2
s > roll
roll > third six?
third six? > back to the start field: yes
third six? > walk, then jump: no
walk, then jump > six, and not won?
six, and not won? > roll: yes
six, and not won? > next player: no
back to the start field > next player
::

::useq A turn with a ladder
Screen | g: Game | d: Dice | b: Board
0>1: playTurn()
1>1: Anna is first in the queue
1>2: roll()
2-->1: 4
1>3: move(0, 4)
3>3: 0 + 4 = 4, ladder to 18
3-->1: 18
1>1: Anna to the end
1-->0: Turn(Anna, [4], 0, 18)
::

## Write
The board checks its jumps once, in the constructor. After that nobody has to think about bad boards.

```java
import java.util.*;

interface Dice { int roll(); }

class RandomDice implements Dice {
    private final Random random = new Random();
    public int roll() { return random.nextInt(6) + 1; }
}

class Board {
    private final int last;
    private final Map<Integer, Integer> jumps;            // from -> to, up or down

    Board(int last, Map<Integer, Integer> jumps) {
        for (var j : jumps.entrySet()) {
            int from = j.getKey(), to = j.getValue();
            if (from < 1 || from >= last || to < 1 || to > last || from == to)
                throw new IllegalArgumentException("bad jump " + from + " to " + to);
            if (jumps.containsKey(to))
                throw new IllegalArgumentException("two jumps meet at " + to);
        }
        this.last = last;
        this.jumps = Map.copyOf(jumps);
    }
    boolean isLast(int field) { return field == last; }

    int move(int from, int roll) {
        int to = from + roll;
        if (to > last) return from;                       // too far: stay
        return jumps.getOrDefault(to, to);
    }
}
```
```python
import random
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass

Dice = Callable[[], int]  # one method, so a function is enough

def random_dice() -> int:
    return random.randint(1, 6)

class Board:
    def __init__(self, last: int, jumps: dict[int, int]) -> None:
        for start, to in jumps.items():
            if not (1 <= start < last and 1 <= to <= last) or start == to:
                raise ValueError(f"bad jump {start} to {to}")
            if to in jumps:
                raise ValueError(f"two jumps meet at {to}")
        self._last = last
        self._jumps = dict(jumps)  # from -> to, up or down

    def is_last(self, field: int) -> bool:
        return field == self._last

    def move(self, start: int, roll: int) -> int:
        to = start + roll
        if to > self._last:
            return start  # too far: stay
        return self._jumps.get(to, to)
```

Now the game. The loop is the picture from above, line by line.

```java
class Player {
    final String name;
    int position = 0;                                     // 0 = not on the board yet
    Player(String name) { this.name = name; }
}
record Turn(String player, List<Integer> rolls, int from, int to, boolean won) { }

class Game {
    private final Board board;
    private final Dice dice;
    private final Deque<Player> queue = new ArrayDeque<>();
    private boolean over = false;

    Game(Board board, Dice dice, List<String> names) {
        if (names.size() < 2) throw new IllegalArgumentException("two players or more");
        this.board = board;
        this.dice = dice;
        for (String n : names) queue.addLast(new Player(n));
    }
    synchronized Turn playTurn() {
        if (over) throw new IllegalStateException("the game is over");
        Player p = queue.pollFirst();
        int start = p.position, roll;
        List<Integer> rolls = new ArrayList<>();
        do {
            roll = dice.roll();
            rolls.add(roll);
            if (roll == 6 && rolls.size() == 3) {         // third six: turn is lost
                p.position = start;
                break;
            }
            p.position = board.move(p.position, roll);
            over = board.isLast(p.position);
        } while (roll == 6 && !over);
        queue.addLast(p);
        return new Turn(p.name, rolls, start, p.position, over);
    }
}

Iterator<Integer> list = List.of(4, 6, 6, 6, 5, 6, 3, 3, 2, 6, 6, 5, 1, 4, 5, 1).iterator();
Board small = new Board(30, Map.of(4, 18, 17, 5, 26, 12));
Game g = new Game(small, list::next, List.of("Anna", "Ben"));
Turn t;
do {
    t = g.playTurn();
    System.out.printf("%s rolls %s: %d to %d%n", t.player(), t.rolls(), t.from(), t.to());
} while (!t.won());
System.out.println(t.player() + " wins");
```
```python
class Player:
    def __init__(self, name: str) -> None:
        self.name = name
        self.position = 0  # 0 = not on the board yet

@dataclass(frozen=True)
class Turn:
    player: str
    rolls: list[int]
    start: int
    to: int
    won: bool

class Game:
    def __init__(self, board: Board, dice: Dice, names: list[str]) -> None:
        if len(names) < 2:
            raise ValueError("two players or more")
        self._board = board
        self._dice = dice
        self._queue = deque(Player(n) for n in names)
        self._over = False

    def play_turn(self) -> Turn:
        if self._over:
            raise ValueError("the game is over")
        p = self._queue.popleft()
        start = p.position
        rolls: list[int] = []
        while True:
            roll = self._dice()
            rolls.append(roll)
            if roll == 6 and len(rolls) == 3:  # third six: turn is lost
                p.position = start
                break
            p.position = self._board.move(p.position, roll)
            self._over = self._board.is_last(p.position)
            if roll != 6 or self._over:
                break
        self._queue.append(p)
        return Turn(p.name, rolls, start, p.position, self._over)

numbers = iter([4, 6, 6, 6, 5, 6, 3, 3, 2, 6, 6, 5, 1, 4, 5, 1])
small = Board(30, {4: 18, 17: 5, 26: 12})
g = Game(small, lambda: next(numbers), ["Anna", "Ben"])
while True:
    t = g.play_turn()
    print(f"{t.player} rolls {t.rolls}: {t.start} to {t.to}")
    if t.won:
        break
print(f"{t.player} wins")
```
```text
Anna rolls [4]: 0 to 18
Ben rolls [6, 6, 6]: 0 to 0
Anna rolls [5]: 18 to 23
Ben rolls [6, 3]: 0 to 9
Anna rolls [3]: 23 to 12
Ben rolls [2]: 9 to 11
Anna rolls [6, 6, 5]: 12 to 29
Ben rolls [1]: 11 to 12
Anna rolls [4]: 29 to 29
Ben rolls [5]: 12 to 5
Anna rolls [1]: 29 to 30
Anna wins
```

The demo uses a small board with 30 fields and a fixed dice, so every special case appears once: a ladder, a snake, three sixes, a roll that is too big. In Java the interface `Dice` has one method, so `list::next` can be a dice. Python takes any function.

::plot The same game as a picture
x: turn
y: field
xt: 0=0, 1=1, 2=2, 3=3, 4=4, 5=5, 6=6
yt: 0=0, 10=10, 20=20, 30=30
line Anna [good]: 0 0, 1 18, 2 23, 3 12, 4 29, 5 29, 6 30
line Ben [hot]: 0 0, 1 0, 2 9, 3 11, 4 12, 5 5
::

## Change: two threads
On one table there is one hand on the dice. Online, a player may tap twice, or two players tap at once. Then two threads run `playTurn` together: both take a player out of the queue, and both change the positions. So the whole turn needs **one lock per game** (`synchronized` in the code). The server also needs a name: `playTurn("Ben")` is refused if Ben is not the first in the queue.

And if Ben goes to sleep? The server starts a clock of 30 seconds for each turn. When it rings, the server rolls for Ben. The clock calls the same method, under the same lock.

## Change: special fields
"Add a field where you miss a turn, and one where you swap places with the leader." Now a jump is no longer enough. A field gets **behaviour**, and that means an interface:

::uml From a table of jumps to a table of effects
Board@0,0.7 | - effects: Map | + effectOn(field): Effect
interface Effect:new@1.6,0.7 | + apply(player, game)
Jump:new@3.2,0 | goes to a field
MissATurn:new@3.2,0.7 | sets skip = 1
SwapWithLeader:new@3.2,1.4 | changes two positions
Board --> 0..* Effect
Jump ..|> Effect
MissATurn ..|> Effect
SwapWithLeader ..|> Effect
::

Do not build this in the first version. The map of jumps was right for the first task, and you change it when the wish comes ([YAGNI](yagni.html)).

::stack What else the interviewer may ask
cols: new wish | what changes | what stays
{good} Two dice | a class `TwoDice` that adds two rolls. Ask what "a six" means now | `Board`, `Game`
{good} Another board | other numbers for the constructor, maybe from a file | everything
{tcp} Stop and go on tomorrow | save positions, the order of the queue, and `over` | the rules
{tcp} Show the game on a screen | listeners that get each `Turn` | the rules
{warm} Play until the last one | the winner leaves the queue, and the game ends when one is left | `Board`, `Dice`
::

## How to say it
> "I have a board that knows its last field and one table of jumps, because snakes and ladders are the same thing in two directions. The dice is an interface, so I can test with fixed numbers. The game holds a queue of players and the rules of a turn, and it returns a record of what happened. If fields get more abilities, the table of jumps becomes a table of effects."

## The official words
| They say | It means |
| **Round robin** | All get their turn in the same order, again and again: the queue |
| **Strategy pattern** | The dice as an object that can be exchanged: real luck or fixed numbers |
| **Dependency injection** | The dice is handed in from outside |
| **Deterministic** | The same numbers always give the same game, so it can be tested |
| **Validation** | The board checks its jumps once, in the constructor |

!! A snake and a ladder are the same: a jump from one field to another.
!! Hand the dice in from outside. Then luck can be tested.
!! A queue finds the next player, for any number of players.

?? Why is one map better than the classes Snake and Ladder?
Both have the same data and the same behaviour: who lands here goes there. Two classes would mean the same code twice.
?? Why is the dice an interface?
A test needs known numbers. With a fixed dice every rule, for example three sixes, can be checked again and again.
?? How do you find the next player with five players?
Take the first from a queue, let them play, and put them at the end.
?? Why does playTurn return a record and print nothing?
The rules do not know who is interested. A screen, a test or a log can use the same record.
?? When would you give a field its own class or interface?
When fields differ in behaviour, for example "miss a turn" or "swap places". A plain jump is only data.

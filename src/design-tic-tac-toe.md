title: Design tic tac toe
sum: The friendliest design question: a board, two players, and a trick that finds the winner without searching.
words: tic tac toe noughts and crosses game board players turn win check O(1) counters draw NxN computer player strategy low level design
code: ttt ttt
---
Two players, nine fields, three in a row wins. Everybody knows the rules, so the interviewer looks only at your **design**: which class knows what, who checks the rules, and how you find the winner. It is a good first question, because the whole answer fits into 25 minutes.

> ex: Two friends and a napkin|Anna and Ben play in a café. The **napkin** knows what is written where. A **third friend** watches: "Not your turn, Ben", "this field is taken", "Anna wins". The napkin does not know the rules, and the friend does not draw. In our design these two jobs become two classes.

## Ask
**Interviewer:** "Please design tic tac toe."

::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} Is the board always 3 × 3? | "For now, yes." | size is a value, not a fixed 3
{good} Two people at one computer? | "Yes." | no network, no accounts
{hot} What if somebody plays wrong? | "Say what is wrong, nothing changes." | check first, then change
{good} Who begins? | "X." | turn starts with X
{good} Win and draw? | "Both must be noticed at once." | check after every move
{warm} A computer player? | "Maybe later." | leave a place for it, build nothing
::

## Name
Go through the story and collect the nouns. Then ask of each: does it have data **and** behaviour?

::cells What becomes a class?
row class: Board:hot, Game:hot
row enum: Mark:new, Status:new
row only a value: field, name, row, column
::

**Why is a field not a class?** It holds X, O or nothing. It has no behaviour and no other data. A table of marks is enough. If each field later gets a colour, a bonus or a trap, it becomes a class. Say this aloud: it shows that you decide, and do not just collect nouns.

## Draw: first the board
The board has one job: remember the marks, and say whether a line is complete.

::uml Step 1: the board
Board:hl@0,0 | - fields: Mark[][] | - rows: int[] | - cols: int[] | - diagonal: int | - antiDiagonal: int | + isFree(row, col): boolean | + isFull(): boolean | + put(row, col, mark): boolean
enum Mark@1.8,0 | X | O | + other(): Mark
Board --> 0..* Mark: holds
::

What are these numbers for? The simple way to find a winner is to look at **all** lines after each move. That works. But there is a nicer way: **count**. Every X adds 1 to its row and its column, every O takes 1 away. If a counter reaches +3 or -3, the line is complete.

::cells Five moves played. The counters at the right and below
row row 0: O:warm, .:dim, X:ok, :gap, 0
row row 1: .:dim, X:ok, .:dim, :gap, +1
row row 2: O:warm, .:dim, X:ok, :gap, 0
row counters: -2:hot, +1, +2:hot
note: Column 0 stands at -2: one more O there would win. Column 2 stands at +2: one more X there would win.
::

The two diagonals get one counter each. A move touches at most four counters, no matter how big the board is.

::bars Looks per move
all lines, 3 × 3 | 8 lines × 3 = 24 | 24 | warm
counters, 3 × 3 | 4 | 4 | good
all lines, 10 × 10 | 22 lines × 10 = 220 | 220 | hot
counters, 10 × 10 | 4 | 4 | good
::

> tip: Offer the simple way first|"I could check all eight lines, that is 24 looks and fine for 3 × 3. If the board grows, I keep a counter for each line." The interviewer sees that you know both, and why.

## Draw: then the game
The game is the friend who watches. It knows whose turn it is and whether the game is over. It is the only class that the outside world talks to.

::uml Step 2: the game around the board
Game:new@0,0 | - names: Map | - turn: Mark | - status: Status | + play(name, row, col): Status | + winner(): String
Board:dim@1.9,0 | + put(row, col, mark): boolean
enum Mark:dim@3.4,0 | X | O
enum Status:new@1.9,1.1 | RUNNING | WON | DRAW
Game *--> 1 Board
Board --> 0..* Mark
Game --> 1 Status
::

::state The life of a game
s:start@0,0.5 | X to move@1,0.5 | O to move@2.8,0.5 | WON:ok@2.8,1.6 | DRAW:dim@1,1.6
s > X to move
X to move > O to move: good move
O to move > X to move: good move
X to move > WON: line
O to move > WON: line
X to move > DRAW: board full
::

Why can only X end with a draw? X begins, and nine is an odd number. So X always makes the last move.

One move, step by step:

::useq Anna plays the middle
Anna:actor | g: Game | b: Board
0>1: play("Anna", 1, 1)
1>1: running? Anna's turn?
1>2: isFree(1, 1)
2-->1: true
1>2: put(1, 1, X)
2>2: counters + 1
2-->1: false, no line yet
1>1: turn = O
1-->0: RUNNING
::

All checks come **before** the first change. If a check fails, nothing has happened yet, and the same player simply tries again.

## Write
First the board. Java uses `null` for an empty field, Python uses `None`.

```java
import java.util.*;

enum Mark {
    X, O;
    Mark other() { return this == X ? O : X; }
}

class Board {
    private final int size;
    private final Mark[][] fields;                        // null = empty
    private final int[] rows, cols;                       // X counts +1, O counts -1
    private int diagonal, antiDiagonal, filled;

    Board(int size) {
        this.size = size;
        fields = new Mark[size][size];
        rows = new int[size];
        cols = new int[size];
    }
    boolean contains(int row, int col) {
        return row >= 0 && row < size && col >= 0 && col < size;
    }
    boolean isFree(int row, int col) { return fields[row][col] == null; }
    boolean isFull() { return filled == size * size; }

    /** Writes the mark. True = this move completes a line. */
    boolean put(int row, int col, Mark mark) {
        int one = mark == Mark.X ? 1 : -1;
        fields[row][col] = mark;
        filled++;
        rows[row] += one;
        cols[col] += one;
        if (row == col) diagonal += one;
        if (row + col == size - 1) antiDiagonal += one;
        int goal = one * size;                            // +3 for X, -3 for O
        return rows[row] == goal || cols[col] == goal
            || diagonal == goal || antiDiagonal == goal;
    }
    @Override public String toString() {
        StringBuilder text = new StringBuilder();
        for (Mark[] row : fields) {
            StringJoiner line = new StringJoiner(" ");
            for (Mark m : row) line.add(m == null ? "." : m.name());
            text.append(line).append('\n');
        }
        return text.toString();
    }
}
```
```python
from enum import Enum
from threading import Lock

class Mark(Enum):
    X = "X"
    O = "O"

    def other(self) -> "Mark":
        return Mark.O if self is Mark.X else Mark.X

class Board:
    def __init__(self, size: int) -> None:
        self._size = size
        self._fields: list[list[Mark | None]] = [[None] * size for _ in range(size)]
        self._rows = [0] * size  # X counts +1, O counts -1
        self._cols = [0] * size
        self._diagonal = 0
        self._anti_diagonal = 0
        self._filled = 0

    def contains(self, row: int, col: int) -> bool:
        return 0 <= row < self._size and 0 <= col < self._size

    def is_free(self, row: int, col: int) -> bool:
        return self._fields[row][col] is None

    def is_full(self) -> bool:
        return self._filled == self._size ** 2

    def put(self, row: int, col: int, mark: Mark) -> bool:
        """Writes the mark. True = this move completes a line."""
        one = 1 if mark is Mark.X else -1
        self._fields[row][col] = mark
        self._filled += 1
        self._rows[row] += one
        self._cols[col] += one
        if row == col:
            self._diagonal += one
        if row + col == self._size - 1:
            self._anti_diagonal += one
        goal = one * self._size  # +3 for X, -3 for O
        return goal in (self._rows[row], self._cols[col],
                        self._diagonal, self._anti_diagonal)

    def __str__(self) -> str:
        return "\n".join(" ".join(m.value if m else "." for m in row)
                         for row in self._fields)
```

Now the game. Look at `play`: four checks, one change, one decision. When somebody wins, `turn` simply stays with the winner.

```java
enum Status { RUNNING, WON, DRAW }

class Game {
    private final Board board;
    private final Map<Mark, String> names;
    private Mark turn = Mark.X;
    private Status status = Status.RUNNING;

    Game(int size, String playsX, String playsO) {
        board = new Board(size);
        names = Map.of(Mark.X, playsX, Mark.O, playsO);
    }
    synchronized Status play(String name, int row, int col) {
        if (status != Status.RUNNING) throw new IllegalStateException("the game is over");
        if (!names.get(turn).equals(name))
            throw new IllegalStateException("it is the turn of " + names.get(turn));
        if (!board.contains(row, col)) throw new IllegalArgumentException("no such field");
        if (!board.isFree(row, col)) throw new IllegalStateException("the field is taken");

        if (board.put(row, col, turn)) status = Status.WON;
        else if (board.isFull()) status = Status.DRAW;
        else turn = turn.other();
        return status;
    }
    synchronized String winner() {
        return status == Status.WON ? names.get(turn) : "nobody";
    }
    @Override public String toString() { return board.toString(); }
}

record Move(String name, int row, int col) { }

List<Move> moves = List.of(
    new Move("Anna", 1, 1), new Move("Ben", 1, 1), new Move("Ben", 0, 0),
    new Move("Ben", 0, 1), new Move("Anna", 0, 2), new Move("Ben", 2, 0),
    new Move("Anna", 1, 0), new Move("Ben", 2, 2), new Move("Anna", 1, 2),
    new Move("Ben", 0, 1));
Game g = new Game(3, "Anna", "Ben");
for (Move m : moves) {
    try {
        Status s = g.play(m.name(), m.row(), m.col());
        System.out.println(m.name() + " " + m.row() + "," + m.col() + ": " + s);
    } catch (RuntimeException e) {
        System.out.println(m.name() + ": " + e.getMessage());
    }
}
System.out.print(g);
System.out.println("winner: " + g.winner());
```
```python
class Status(Enum):
    RUNNING = 1
    WON = 2
    DRAW = 3

class Game:
    def __init__(self, size: int, plays_x: str, plays_o: str) -> None:
        self._board = Board(size)
        self._names = {Mark.X: plays_x, Mark.O: plays_o}
        self._turn = Mark.X
        self._status = Status.RUNNING
        self._lock = Lock()

    def play(self, name: str, row: int, col: int) -> Status:
        with self._lock:
            if self._status is not Status.RUNNING:
                raise ValueError("the game is over")
            if self._names[self._turn] != name:
                raise ValueError(f"it is the turn of {self._names[self._turn]}")
            if not self._board.contains(row, col):
                raise ValueError("no such field")
            if not self._board.is_free(row, col):
                raise ValueError("the field is taken")

            if self._board.put(row, col, self._turn):
                self._status = Status.WON
            elif self._board.is_full():
                self._status = Status.DRAW
            else:
                self._turn = self._turn.other()
            return self._status

    def winner(self) -> str:
        return self._names[self._turn] if self._status is Status.WON else "nobody"

    def __str__(self) -> str:
        return str(self._board)

moves = [("Anna", 1, 1), ("Ben", 1, 1), ("Ben", 0, 0), ("Ben", 0, 1),
         ("Anna", 0, 2), ("Ben", 2, 0), ("Anna", 1, 0), ("Ben", 2, 2),
         ("Anna", 1, 2), ("Ben", 0, 1)]
g = Game(3, "Anna", "Ben")
for name, row, col in moves:
    try:
        print(f"{name} {row},{col}: {g.play(name, row, col).name}")
    except ValueError as e:
        print(f"{name}: {e}")
print(g)
print(f"winner: {g.winner()}")
```
```text
Anna 1,1: RUNNING
Ben: the field is taken
Ben 0,0: RUNNING
Ben: it is the turn of Anna
Anna 0,2: RUNNING
Ben 2,0: RUNNING
Anna 1,0: RUNNING
Ben 2,2: RUNNING
Anna 1,2: WON
Ben: the game is over
O . X
X X X
O . O
winner: Anna
```

## Change: two taps at the same moment
Imagine the game on a server. Anna's phone is slow, so Anna taps twice. Two threads call `play` at once. Both ask "is the field free?", both hear yes, both count. The counters are wrong for the rest of the game.

::lanes Without a lock: one tap counts twice
x: 0, 1, 2, 3, 4
lane tap 1 :: 0-1 free? yes:ok; 2-3 put: +1:warm
lane tap 2 :: 1-2 free? yes:hot; 3-4 put: +1:hot
mark 4: row counts 2 for one X
::

The answer is one lock **per game**: that is the `synchronized`, or the `Lock` in Python. "Look, then change" becomes one step. The second tap then hears "it is the turn of Ben". A thousand other games are not slowed down, because each game has its own lock. More about this in [Two people at once](concurrency.html).

## Change: a computer player
"Now I want to play against the computer." Today a player is only a name. Now players differ in **behaviour**: a person taps, a computer thinks. That is the moment for an interface, the [Strategy](strategy.html) pattern.

::uml Who chooses the next field?
Game@0,0.5 | + playTurn()
interface Player:new@1.5,0.5 | + choose(board): Field
Person:new@3.1,0 | waits for a tap
EasyComputer:new@3.1,0.6 | any free field
GoodComputer:new@3.1,1.3 | win, else block, | else the middle
Game --> 2 Player: asks
Person ..|> Player
EasyComputer ..|> Player
GoodComputer ..|> Player
::

::stack What else the interviewer may ask
cols: new wish | what changes | what stays
{good} Board of 5 × 5 | only `new Game(5, ...)` | everything
{tcp} Four in a row on a big board | the counters do not help: from the new mark, count to both sides in 4 directions | `Game`
{tcp} Take back a move | `Game` keeps a list of moves, `Board` gets `remove` that counts back | the checks
{tcp} Table of winners | a listener that hears "game over", see [Observer](observer.html) | `Board`, `Game`
{tcp} Three players | more marks, one counter per mark and line | the flow of `play`
::

## How to say it
> "I have two classes. The board remembers the marks and keeps a counter for each line, so a win is found with four looks. The game knows the rules: whose turn it is, and whether it is over. It checks everything first and changes only at the end. The size is a parameter. If a computer player comes, I put an interface between the game and the choice of the field."

## The official words
| They say | It means |
| **Constant time, O(1)** | Always the same few steps, however big the board is |
| **Single responsibility** | One job for each class: the board remembers, the game knows the rules |
| **State machine** | A few states and fixed steps between them: RUNNING, WON, DRAW |
| **Race condition** | Two taps at once, and both see the field as free |
| **Extensible** | New wishes, such as a computer player, fit in without a rewrite |

!! Two jobs, two classes: the board remembers, the game knows the rules.
!! Counters for rows, columns and diagonals find the winner with four looks, for any size.
!! Check everything first, change at the end, and put a lock around both.

?? Why is there no class for a single field?
A field holds only X, O or nothing. Without behaviour or more data, a value in a table is enough.
?? How do the counters find a winner?
X adds 1, O takes 1 away. When a line's counter reaches +size or -size, that line belongs to one player.
?? Why must all checks come before the first change?
If a check fails, nothing has been changed yet, so the game is still correct and the player can try again.
?? What goes wrong when two threads call play at the same time?
Both may see the field as free, and both count. One mark is counted twice. A lock per game prevents it.
?? The interviewer wants a computer player. What do you change?
Players get an interface with "choose a field". A person and a computer implement it in their own way. Board and rules stay.

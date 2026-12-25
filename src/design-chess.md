title: Design chess, part 1: how the pieces move
sum: Six kinds of pieces, but only three rules of movement. The board asks, the rule answers.
words: chess game design pieces polymorphism strategy move rule slide step pawn board composition inheritance low level design
code: chess chess
---
Chess has many rules. Nobody can write all of them in 45 minutes. The interviewer wants to see how you **cut**: which parts exist, where each rule lives, and what you leave for later. You only need to know how the pieces move. This part is about the pieces. [Part 2](design-chess-game.html) is about the king, the end of the game, and taking moves back.

> ex: A leader of a meeting|Every guest at the table speaks a different language. The leader does not learn all of them. They only ask each guest: "What do you want?", and a translator beside the guest answers. In our design the board asks each piece: **"Where could you go?"** The rule beside the piece answers. Nobody asks "What kind are you?".

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} Two people, one board? | "Yes, no computer player." | no search, no network
{hot} Must the program refuse wrong moves? | "Yes, all of them." | this is the heart
{hot} Notice check, checkmate, stalemate? | "Yes." | see part 2
{warm} Castling, en passant, promotion? | "Not now. Show me later where they belong." | three special moves less
{tcp} Take back a move? | "Yes, please." | keep each move as an object
{good} A clock? | "No." | leave out
::

## Name: six pieces, three rules
The usual answer is one class for each piece, all children of an abstract `Piece`. That works. But look closely at **how** they move:

::stack How does each piece move?
cols: piece | directions | how far
{tcp} Rook | 4 straight | as far as the way is free
{tcp} Bishop | 4 diagonal | as far as the way is free
{tcp} Queen | all 8 | as far as the way is free
{good} King | all 8 | exactly one step
{good} Knight | 8 jumps | exactly one jump
{hot} Pawn | forward, beats diagonally | one step, two from its first row
::

Rook, bishop and queen do the same thing in other directions. King and knight do too. So there are only **three rules**: `Slide`, `Step` and `PawnRule`.

::cells Slide: a rook looks to both sides
row field: a, b, c, d, e, f, g, h
row: P:ok, .:new, .:new, R:hot, .:new, p:warm, ., .
note: The rook R can go to b, c and e, and it can beat the enemy p on f. It stops before its own pawn P. It never sees g and h.
::

::cells Step: the knight's eight jumps
row: ., X:new, ., X:new, .
row: X:new, ., ., ., X:new
row: ., ., N:hot, ., .
row: X:new, ., ., ., X:new
row: ., X:new, ., X:new, .
note: Two fields in one direction and one to the side. What stands between does not matter.
::

::cells Pawn: walks straight, beats sideways
row 4: ., .:ok, .
row 3: p:warm, .:ok, n:warm
row 2: ., P:hot, .
note: The pawn P may walk one or two fields up from its first row, if they are free. It may beat p or n, but only diagonally.
::

## Draw
::uml Pieces and their rules
record Piece@0,0.6 | + kind: Kind | + color: Color
enum Kind:hl@1.6,0.6 | KING | QUEEN | ROOK | BISHOP | KNIGHT | PAWN | + rule: MoveRule
interface MoveRule:new@1.6,2.2 | + targets(board, start, color): List
Slide:new@0,3.6 | - directions: List
Step:new@1.6,3.6 | - offsets: List
PawnRule:new@3.2,3.6
Piece --> 1 Kind
Kind --> 1 MoveRule: moves by
Slide ..|> MoveRule
Step ..|> MoveRule
PawnRule ..|> MoveRule
::

A piece **has** a rule. That is [composition instead of inheritance](composition-over-inheritance.html). Six pieces become six *lines* in an enum, not six classes. If the interviewer expects six subclasses, say: "I see only three different behaviours, so I give each kind a rule." Both answers are good, if you can explain them.

::useq Where can the knight on b1 go?
Game | b: Board | r: Step
0>1: at(b1)
1-->0: white knight
0>2: targets(board, b1, WHITE)
2>1: has(a3, WHITE)?
1-->2: no, so a3 is possible
2>1: has(d2, WHITE)?
1-->2: yes, own pawn, not possible
2-->0: a3, c3
::

## Write
A position is a small value with row and column. `targets` answers only "where could this piece go?". It does not think about the king.

```java
import java.util.*;

enum Color {
    WHITE, BLACK;
    Color other() { return this == WHITE ? BLACK : WHITE; }
}
record Pos(int row, int col) {                            // row 0 = White's first row
    static Pos of(String s) { return new Pos(s.charAt(1) - '1', s.charAt(0) - 'a'); }
    Pos plus(int rows, int cols) { return new Pos(row + rows, col + cols); }
    boolean onBoard() { return row >= 0 && row < 8 && col >= 0 && col < 8; }
    @Override public String toString() { return "" + (char) ('a' + col) + (row + 1); }
}

interface MoveRule { List<Pos> targets(Board b, Pos start, Color color); }

record Slide(int[][] directions) implements MoveRule {    // as far as the way is free
    public List<Pos> targets(Board b, Pos start, Color color) {
        List<Pos> result = new ArrayList<>();
        for (int[] d : directions) {
            Pos p = start.plus(d[0], d[1]);
            for (; p.onBoard() && b.at(p) == null; p = p.plus(d[0], d[1])) result.add(p);
            if (b.has(p, color.other())) result.add(p);
        }
        return result;
    }
}
record Step(int[][] offsets) implements MoveRule {        // exactly one step or jump
    public List<Pos> targets(Board b, Pos start, Color color) {
        List<Pos> result = new ArrayList<>();
        for (int[] o : offsets) {
            Pos p = start.plus(o[0], o[1]);
            if (p.onBoard() && !b.has(p, color)) result.add(p);
        }
        return result;
    }
}
class PawnRule implements MoveRule {
    public List<Pos> targets(Board b, Pos start, Color color) {
        int up = color == Color.WHITE ? 1 : -1, home = color == Color.WHITE ? 1 : 6;
        List<Pos> result = new ArrayList<>();
        Pos one = start.plus(up, 0), two = start.plus(2 * up, 0);
        if (one.onBoard() && b.at(one) == null) {
            result.add(one);
            if (start.row() == home && b.at(two) == null) result.add(two);
        }
        for (Pos p : List.of(start.plus(up, -1), start.plus(up, 1)))
            if (b.has(p, color.other())) result.add(p);
        return result;
    }
}
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass
from enum import Enum

class Color(Enum):
    WHITE = 1
    BLACK = 2

    def other(self) -> "Color":
        return Color.BLACK if self is Color.WHITE else Color.WHITE

@dataclass(frozen=True)
class Pos:
    row: int  # 0 = White's first row
    col: int

    @staticmethod
    def of(name: str) -> "Pos":  # "e4"
        return Pos(int(name[1]) - 1, ord(name[0]) - ord("a"))

    def plus(self, rows: int, cols: int) -> "Pos":
        return Pos(self.row + rows, self.col + cols)

    def on_board(self) -> bool:
        return 0 <= self.row < 8 and 0 <= self.col < 8

    def __str__(self) -> str:
        return "abcdefgh"[self.col] + str(self.row + 1)

Steps = list[tuple[int, int]]

class MoveRule(ABC):
    @abstractmethod
    def targets(self, b: "Board", start: Pos, color: Color) -> list[Pos]: ...

class Slide(MoveRule):  # as far as the way is free
    def __init__(self, directions: Steps) -> None:
        self._directions = directions

    def targets(self, b: "Board", start: Pos, color: Color) -> list[Pos]:
        result = []
        for d in self._directions:
            p = start.plus(*d)
            while p.on_board() and b.at(p) is None:
                result.append(p)
                p = p.plus(*d)
            if b.has(p, color.other()):
                result.append(p)
        return result

class Step(MoveRule):  # exactly one step or jump
    def __init__(self, offsets: Steps) -> None:
        self._offsets = offsets

    def targets(self, b: "Board", start: Pos, color: Color) -> list[Pos]:
        places = [start.plus(*o) for o in self._offsets]
        return [p for p in places if p.on_board() and not b.has(p, color)]

class PawnRule(MoveRule):
    def targets(self, b: "Board", start: Pos, color: Color) -> list[Pos]:
        up, home = (1, 1) if color is Color.WHITE else (-1, 6)
        result = []
        one, two = start.plus(up, 0), start.plus(2 * up, 0)
        if one.on_board() and b.at(one) is None:
            result.append(one)
            if start.row == home and b.at(two) is None:
                result.append(two)
        for p in (start.plus(up, -1), start.plus(up, 1)):
            if b.has(p, color.other()):
                result.append(p)
        return result
```

Now the kinds, and the board. The board is a map from position to piece. Empty fields are simply not in the map. `apply` and `undo` are small, but part 2 is built on them.

```java
class Steps {
    static final int[][] STRAIGHT = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
    static final int[][] DIAGONAL = {{1, 1}, {1, -1}, {-1, 1}, {-1, -1}};
    static final int[][] ALL = {{1, 0}, {-1, 0}, {0, 1}, {0, -1},
                                {1, 1}, {1, -1}, {-1, 1}, {-1, -1}};
    static final int[][] JUMPS = {{1, 2}, {2, 1}, {-1, 2}, {-2, 1},
                                  {1, -2}, {2, -1}, {-1, -2}, {-2, -1}};
}
enum Kind {
    KING(new Step(Steps.ALL)), QUEEN(new Slide(Steps.ALL)),
    ROOK(new Slide(Steps.STRAIGHT)), BISHOP(new Slide(Steps.DIAGONAL)),
    KNIGHT(new Step(Steps.JUMPS)), PAWN(new PawnRule());
    final MoveRule rule;
    Kind(MoveRule rule) { this.rule = rule; }
}
record Piece(Kind kind, Color color) { }
record Move(Pos from, Pos to, Piece piece, Piece beaten) { }   // beaten may be null

class Board {
    private final Map<Pos, Piece> pieces = new HashMap<>();

    Board() {
        Kind[] back = {Kind.ROOK, Kind.KNIGHT, Kind.BISHOP, Kind.QUEEN,
                       Kind.KING, Kind.BISHOP, Kind.KNIGHT, Kind.ROOK};
        for (Color c : Color.values())
            for (int col = 0; col < 8; col++) {
                pieces.put(new Pos(c == Color.WHITE ? 0 : 7, col), new Piece(back[col], c));
                pieces.put(new Pos(c == Color.WHITE ? 1 : 6, col), new Piece(Kind.PAWN, c));
            }
    }
    Piece at(Pos p) { return pieces.get(p); }
    boolean has(Pos p, Color c) { return at(p) != null && at(p).color() == c; }
    List<Pos> placesOf(Color c) {
        return pieces.keySet().stream().filter(p -> has(p, c)).toList();
    }
    List<Move> movesFrom(Pos start) {                     // by the rule of the piece only
        Piece p = at(start);
        return p.kind().rule.targets(this, start, p.color()).stream()
            .map(to -> new Move(start, to, p, at(to))).toList();
    }
    void apply(Move m) {
        pieces.remove(m.from());
        pieces.put(m.to(), m.piece());
    }
    void undo(Move m) {
        pieces.remove(m.to());
        pieces.put(m.from(), m.piece());
        if (m.beaten() != null) pieces.put(m.to(), m.beaten());
    }
}

Board b = new Board();
for (String s : List.of("b1", "e2", "f1")) {
    var to = b.movesFrom(Pos.of(s)).stream().map(m -> "" + m.to()).sorted().toList();
    System.out.println(b.at(Pos.of(s)).kind() + " " + s + ": " + to);
}
Move first = b.movesFrom(Pos.of("e2")).get(1);
b.apply(first);
System.out.println("after " + first.from() + " to " + first.to());
System.out.println("BISHOP f1 has " + b.movesFrom(Pos.of("f1")).size() + " moves");
b.undo(first);
System.out.println("taken back: " + b.movesFrom(Pos.of("f1")).size());
```
```python
STRAIGHT = [(1, 0), (-1, 0), (0, 1), (0, -1)]
DIAGONAL = [(1, 1), (1, -1), (-1, 1), (-1, -1)]
JUMPS = [(1, 2), (2, 1), (-1, 2), (-2, 1), (1, -2), (2, -1), (-1, -2), (-2, -1)]

class Kind(Enum):
    KING = Step(STRAIGHT + DIAGONAL)
    QUEEN = Slide(STRAIGHT + DIAGONAL)
    ROOK = Slide(STRAIGHT)
    BISHOP = Slide(DIAGONAL)
    KNIGHT = Step(JUMPS)
    PAWN = PawnRule()

@dataclass(frozen=True)
class Piece:
    kind: Kind
    color: Color

@dataclass(frozen=True)
class Move:
    start: Pos
    to: Pos
    piece: Piece
    beaten: Piece | None

class Board:
    def __init__(self) -> None:
        self._pieces: dict[Pos, Piece] = {}
        back = [Kind.ROOK, Kind.KNIGHT, Kind.BISHOP, Kind.QUEEN,
                Kind.KING, Kind.BISHOP, Kind.KNIGHT, Kind.ROOK]
        for color, first, second in ((Color.WHITE, 0, 1), (Color.BLACK, 7, 6)):
            for col, kind in enumerate(back):
                self._pieces[Pos(first, col)] = Piece(kind, color)
                self._pieces[Pos(second, col)] = Piece(Kind.PAWN, color)

    def at(self, p: Pos) -> Piece | None:
        return self._pieces.get(p)

    def has(self, p: Pos, color: Color) -> bool:
        piece = self.at(p)
        return piece is not None and piece.color is color

    def places_of(self, color: Color) -> list[Pos]:
        return [p for p in self._pieces if self.has(p, color)]

    def moves_from(self, start: Pos) -> list[Move]:  # by the rule of the piece only
        piece = self._pieces[start]
        targets = piece.kind.value.targets(self, start, piece.color)
        return [Move(start, to, piece, self.at(to)) for to in targets]

    def apply(self, m: Move) -> None:
        del self._pieces[m.start]
        self._pieces[m.to] = m.piece

    def undo(self, m: Move) -> None:
        del self._pieces[m.to]
        self._pieces[m.start] = m.piece
        if m.beaten:
            self._pieces[m.to] = m.beaten

b = Board()
for s, kind in (("b1", "KNIGHT"), ("e2", "PAWN"), ("f1", "BISHOP")):
    places = sorted(str(m.to) for m in b.moves_from(Pos.of(s)))
    print(f"{kind} {s}: [{', '.join(places)}]")
first = b.moves_from(Pos.of("e2"))[1]
b.apply(first)
print(f"after {first.start} to {first.to}")
print(f"BISHOP f1 has {len(b.moves_from(Pos.of('f1')))} moves")
b.undo(first)
print(f"taken back: {len(b.moves_from(Pos.of('f1')))}")
```
```text
KNIGHT b1: [a3, c3]
PAWN e2: [e3, e4]
BISHOP f1: []
after e2 to e4
BISHOP f1 has 5 moves
taken back: 0
```

## Change: a new piece
"Add an archbishop, which moves like a bishop **and** like a knight." With six subclasses you now ask: which one is the parent? With rules you put two together:

::uml A rule made of two rules
interface MoveRule@1.6,0 | + targets(...): List
Slide:dim@0,1.3
Step:dim@1.6,1.3
Both:new@3.2,1.3 | - first: MoveRule | - second: MoveRule | + targets(...): both lists together
Slide ..|> MoveRule
Step ..|> MoveRule
Both ..|> MoveRule
Both --> 2 MoveRule
::

One new line in the enum, one new class, and nothing old is touched. That is the [open/closed principle](ocp.html) at work.

## How to say it
> "Six pieces, but only three ways to move. So each kind has a move rule: slide, step, or pawn. The board is a map from position to piece. It asks the rule for the targets, and it can apply and undo a move. A new piece is a new line, maybe a new rule."

## The official words
| They say | It means |
| **Polymorphism** | One call, `targets`, and each rule answers in its own way |
| **Strategy pattern** | Each kind of piece holds its way of moving as an object |
| **Value object** | Only a value, such as a position: equal row and column mean the same field |
| **Command pattern** | A move as an object that can be applied and undone |

!! Ask the piece "where could you go?", never "what kind are you?".
!! Look for equal behaviour. Six names do not mean six classes.
!! A move is an object, so it can be applied and taken back.

?? Why are three rules enough for six pieces?
Rook, bishop and queen slide in different directions, king and knight make one step or jump. Only the pawn is really different.
?? What is the difference between Slide and Step?
Slide goes on until something is in the way. Step looks at exactly one field for each offset.
?? Why does a move store the beaten piece?
To take the move back: the beaten piece has to return to the board.
?? How are empty fields stored?
They are not stored. The board is a map from position to piece, and a missing key means empty.
?? A new piece moves like a rook and a knight. What do you add?
One line in the enum with a combined rule. Board and other pieces stay as they are.

title: Design chess, part 2: check, checkmate and the game
sum: One question decides everything: is my own king safe after this move? The answer is short, because the program simply tries.
words: chess check checkmate stalemate legal move validation undo history castling en passant promotion game clock low level design
code: chess
with: design-chess
---
In [part 1](design-chess.html) each piece learned to say where it could go. But a chess program must know more: a move can be right for the piece and still be **forbidden**. This part adds the referee, the game and the end.

Three words, in case you do not play. **Check**: the king is attacked. **Checkmate**: the king is attacked and no move helps, so the game is lost. **Stalemate**: the king is *not* attacked, but there is no allowed move at all. Then nobody wins.

> ex: A door and a cat|You want to carry a box out of the room. Your arms can do it. But you hold the door closed with your foot, and behind the door waits the cat that wants to escape. You may move the box only if the door stays closed. In chess the box is any piece, and the cat is the attacker behind it.

## The problem: a piece that must stay
::cells White's bishop B protects the king K
row before: K:hot, ., B:ok, ., ., r:warm
row after: K:hot, .:new, .:new, .:new, .:new, r:warm
note: By its own rule the bishop may leave the row. But then the black rook r looks at the king. The move is forbidden.
::

How does the program find that out? You could write clever rules about lines and protectors. Many candidates try this and get lost. There is a much simpler way: **try it**.

::activity Try, look, take back
s:start@0,0 | apply the move:hl@1,0 | king attacked?:d@2,0 | keep it:ok@3,0
undo the move@2,1 | next target@1,1
s > apply the move
apply the move > king attacked?
king attacked? > keep it: no
king attacked? > undo the move: yes
keep it > undo the move
undo the move > next target
next target > apply the move
::

And "attacked" is easy as well: ask all pieces of the other colour for their targets. Is my king among them? Then it is check. No new knowledge is needed, the rules from part 1 do all the work.

::stack Two questions decide the end
cols: allowed move left? | king attacked? | result
{good} yes | no | the game goes on
{tcp} yes | yes | check, and the game goes on
{hot} no | yes | checkmate
{warm} no | no | stalemate, a draw
::

## Draw
Who does this work? Not the board: it only knows where things are. Not the game: it knows turns and history. So we add a **referee**.

::uml The complete design
Game:new@0,0 | - turn: Color | - status: Status | - history: Stack | + play(from, to): Status | + takeBack()
Board:dim@2,0 | + movesFrom(start): List | + apply(move) | + undo(move)
Referee:hl@0.9,1.6 | + inCheck(color): boolean | + legalMoves(start): List | + canMove(color): boolean
record Move:dim@3.4,1.6 | from, to, piece, beaten
enum Status:new@-0.4,1.6 | RUNNING | CHECKMATE | STALEMATE
Game *--> 1 Board
Game *--> 1 Referee
Referee --> Board: tries moves on
Board ..> Move: makes
Game --> 1 Status
::

::useq Black moves the queen from d8 to h4
Ben:actor | g: Game | r: Referee | b: Board
0>1: play("d8", "h4")
1>2: legalMoves(d8)
2>3: movesFrom(d8)
3-->2: 4 moves
2>2: try each one
2-->1: all 4 are legal, also h4
1>3: apply(d8 to h4)
3-->1: ok
1>2: canMove(WHITE)
2-->1: false
1>2: inCheck(WHITE)
2-->1: true
1-->0: CHECKMATE
::

## Write
```java
class Referee {
    private final Board board;
    Referee(Board board) { this.board = board; }

    boolean inCheck(Color c) {
        Piece king = new Piece(Kind.KING, c);
        for (Pos p : board.placesOf(c.other()))
            for (Move m : board.movesFrom(p))
                if (king.equals(m.beaten())) return true;
        return false;
    }
    List<Move> legalMoves(Pos start) {
        List<Move> result = new ArrayList<>();
        for (Move m : board.movesFrom(start)) {
            board.apply(m);                               // try it
            if (!inCheck(m.piece().color())) result.add(m);
            board.undo(m);                                // take it back
        }
        return result;
    }
    boolean canMove(Color c) {
        return board.placesOf(c).stream().anyMatch(p -> !legalMoves(p).isEmpty());
    }
}

enum Status { RUNNING, CHECKMATE, STALEMATE }

class Game {
    private final Board board = new Board();
    private final Referee referee = new Referee(board);
    private final Deque<Move> history = new ArrayDeque<>();
    private Color turn = Color.WHITE;
    private Status status = Status.RUNNING;

    synchronized Status play(String from, String to) {
        if (status != Status.RUNNING) throw new IllegalStateException("the game is over");
        Pos start = Pos.of(from), end = Pos.of(to);
        if (!board.has(start, turn))
            throw new IllegalArgumentException("no piece of " + turn + " on " + from);
        Move move = referee.legalMoves(start).stream().filter(m -> m.to().equals(end))
            .findFirst().orElseThrow(() ->
                new IllegalArgumentException("not allowed: " + from + " to " + to));
        board.apply(move);
        history.push(move);
        turn = turn.other();
        if (!referee.canMove(turn))
            status = referee.inCheck(turn) ? Status.CHECKMATE : Status.STALEMATE;
        return status;
    }
    synchronized void takeBack() {
        board.undo(history.pop());
        turn = turn.other();
        status = Status.RUNNING;
    }
}

Game g = new Game();
String[][] moves = {{"e2", "e5"}, {"f2", "f3"}, {"g2", "g4"}, {"e7", "e5"},
                    {"g2", "g4"}, {"d8", "h4"}, {"a2", "a3"}};
for (String[] m : moves) {
    try { System.out.println(m[0] + " " + m[1] + ": " + g.play(m[0], m[1])); }
    catch (RuntimeException e) { System.out.println(e.getMessage()); }
}
g.takeBack();
System.out.println("taken back, d8 e7: " + g.play("d8", "e7"));
```
```python
from threading import Lock

class Referee:
    def __init__(self, board: Board) -> None:
        self._board = board

    def in_check(self, color: Color) -> bool:
        king = Piece(Kind.KING, color)
        return any(m.beaten == king
                   for p in self._board.places_of(color.other())
                   for m in self._board.moves_from(p))

    def legal_moves(self, start: Pos) -> list[Move]:
        result = []
        for m in self._board.moves_from(start):
            self._board.apply(m)  # try it
            if not self.in_check(m.piece.color):
                result.append(m)
            self._board.undo(m)  # take it back
        return result

    def can_move(self, color: Color) -> bool:
        return any(self.legal_moves(p) for p in self._board.places_of(color))

class Status(Enum):
    RUNNING = 1
    CHECKMATE = 2
    STALEMATE = 3

class Game:
    def __init__(self) -> None:
        self._board = Board()
        self._referee = Referee(self._board)
        self._history: list[Move] = []
        self._turn = Color.WHITE
        self._status = Status.RUNNING
        self._lock = Lock()

    def play(self, start: str, to: str) -> Status:
        with self._lock:
            if self._status is not Status.RUNNING:
                raise ValueError("the game is over")
            if not self._board.has(Pos.of(start), self._turn):
                raise ValueError(f"no piece of {self._turn.name} on {start}")
            legal = self._referee.legal_moves(Pos.of(start))
            move = next((m for m in legal if m.to == Pos.of(to)), None)
            if move is None:
                raise ValueError(f"not allowed: {start} to {to}")
            self._board.apply(move)
            self._history.append(move)
            self._turn = self._turn.other()
            if not self._referee.can_move(self._turn):
                check = self._referee.in_check(self._turn)
                self._status = Status.CHECKMATE if check else Status.STALEMATE
            return self._status

    def take_back(self) -> None:
        with self._lock:
            self._board.undo(self._history.pop())
            self._turn = self._turn.other()
            self._status = Status.RUNNING

g = Game()
for start, to in [("e2", "e5"), ("f2", "f3"), ("g2", "g4"), ("e7", "e5"),
                  ("g2", "g4"), ("d8", "h4"), ("a2", "a3")]:
    try:
        print(f"{start} {to}: {g.play(start, to).name}")
    except ValueError as e:
        print(e)
g.take_back()
print(f"taken back, d8 e7: {g.play('d8', 'e7').name}")
```
```text
not allowed: e2 to e5
f2 f3: RUNNING
no piece of BLACK on g2
e7 e5: RUNNING
g2 g4: RUNNING
d8 h4: CHECKMATE
the game is over
taken back, d8 e7: RUNNING
```

This is the shortest checkmate in chess, two moves for each side:

::cells The end, lower half of the board
row 4: ., ., ., ., ., ., P, q:hot
row 3: ., ., ., ., ., P, .:new, .
row 2: P, P, P, P, P, .:new, ., P
row 1: R, N, B, Q, K:hot, B, N, R
row: a, b, c, d, e, f, g, h
note: Black's queen q on h4 looks over g3 and f2 at White's king K. Nobody can step in between, and the king has no safe field.
::

> tip: How do you test such rules?|Count all possible games from the start. After 1 move there are 20, after 2 there are 400, after 3 there are 8,902. These numbers are well known, and the code above gives exactly them. "I would test the rules by counting moves" is a strong sentence in an interview.

## Change: two threads
`legalMoves` moves pieces for a moment and puts them back. If a second thread draws the board just then, it sees a piece on a wrong field. So all public methods of the game use **one lock per game**. The screen asks the game too, never the board directly.

## Change: the special moves
::stack Where do the missing rules belong?
cols: move | what is special | where it goes
{good} Promotion | a pawn reaches the last row and becomes another piece | `Move` gets the new piece, `apply` puts it there
{tcp} En passant | a pawn beats a pawn beside it, only directly after its double step | the rule needs the **last move**, so hand in the history
{hot} Castling | king and rook move together, only if neither has moved before and the king's way is not attacked | a `Move` with two parts, "has moved" comes from the history
::

So the board stays simple, and a `Move` learns to do more. A `Move` that brings its own `apply` and `undo` is the [Command](command.html) pattern.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} A clock for each player | a `Clock` that is told "the turn has changed", time handed in from outside
{tcp} Play over the network | the server checks each move again. Never trust the screen
{tcp} Computer player | a `Player` interface with `choose(board)`, it uses `legalMoves`
{tcp} Same position three times is a draw | a map from position to counter in the game
::

## How to say it
> "A move is legal if the piece allows it and my own king is safe afterwards. To find out I apply the move, ask whether the king is attacked, and undo it. If the next player has no legal move, it is checkmate or stalemate, depending on the king. The board stores, the referee judges, the game knows turns and history."

## The official words
| They say | It means |
| **Move validation** | The check whether a move is allowed |
| **Pseudo-legal move** | Allowed for the piece, but nobody has looked at the king yet |
| **Backtracking** | Try a step, look at the result, take it back |
| **Invariant** | A rule that is always true: whoever has just moved is not in check |
| **Separation of concerns** | Storing, judging and knowing the turn are three jobs in three classes |

!! Legal means two things: allowed for the piece, and my own king is safe afterwards.
!! Try it, look, take it back. No clever rules about lines and protectors.
!! Board stores, referee judges, game knows the turn. Three jobs, three classes.

?? A bishop may go to a field by its rule, but the move is refused. Why?
The bishop stood between an attacker and its own king. After the move the king would be attacked.
?? How do you find out if a king is attacked?
Ask all pieces of the other colour for their targets. If the king's field is one of them, it is check.
?? What is the difference between checkmate and stalemate in the code?
In both the player has no legal move. If the king is attacked it is checkmate, otherwise stalemate.
?? Why must drawing the board use the same lock as playing?
While a move is tried, a piece stands on another field for a moment. Without the lock the screen could show that.
?? Where does castling fit into this design?
In a move object that moves two pieces. The history tells whether king or rook have moved before.

title: Design a live score service
sum: Cricket scores, ball by ball. Store only what happened, and work out every number from it. Then even mistakes are easy to correct.
words: cricinfo cricket score live match innings over wicket ball commentary scorecard event log event sourcing observer subscribe low level design
code: cric cric cric
---
People follow a cricket match on their phone: the score, each ball, who scored how much. Somebody at the ground types in what happens. You do not have to know cricket for this question. Say so, and ask. That is what the interviewer wants to see.

> ex: The paper roll in the till|An old till prints every sale on a paper roll. In the evening you can work out everything from this roll: the total, how much bread was sold, what Anna sold. And if one line was wrong, you correct **this line** and add up again. You never correct a total by hand.

## Ask: the game in five sentences
- Two teams. One **bats** and collects points, called **runs**. The other one throws the ball. Later they swap.
- One throw is a **ball**. Six balls are an **over**. "3.4" means 3 overs and 4 balls.
- A ball brings 0 to 6 runs. If the batter is out, that is a **wicket**. After 10 wickets the turn of the team, its **innings**, ends.
- A bad throw is a **wide**: 1 run for the batting team, and the ball does not count, it is thrown again.
- The short form, T20, gives each team 20 overs. One-day matches have 50.

::cells One over with seven throws
row throw: 1, 4, wide:warm, 0, wicket:hot, 6, 2
row balls: 0.1, 0.2, 0.2:warm, 0.3, 0.4, 0.5, 1.0
row score: 1/0, 5/0, 6/0, 6/0, 6/1, 12/1, 14/1:ok
note: 14/1 means 14 runs and 1 wicket. The wide gives a run but no ball.
::

::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} What do users see? | "Score, runs of each player, text for each ball." | three views of the same facts
{hot} Can the person at the ground make a mistake? | "Often. The last ball is corrected." | numbers must be easy to repair
{tcp} Does everybody want each ball? | "Some only want wickets." | a listener with a filter
{good} Which kinds of matches? | "T20 and one-day. Longer ones later." | the number of overs is data
{warm} Player pages, photos, tables? | "Leave them out." | name them, go on
::

## Name: store what happened
The first idea of most people is a class with `runs`, `wickets`, `overs`, and `runsOfAnna`. Each ball changes four numbers. Then the umpire says: "that was a six, not a four". Now you must undo four numbers, and one of them will be forgotten.

So store only the **list of balls**. Everything else is a question to this list.

::cells The umpire says: it was a six
row before: 1, 4:hot, wide, 0
row after: 1, 6:ok, wide, 0
row score: 1/0, 7/0:new, 8/0:new, 8/0:new
note: One entry is replaced. All scores after it come out right by themselves.
::

::flow One list, many views
Ball by ball list:hl@0,1
Score 14/1:ok@1.6,0 | Runs of each player:ok@1.6,1 | Text for each ball:ok@1.6,2
Ball by ball list > Score 14/1: add up
Ball by ball list > Runs of each player: group by name
Ball by ball list > Text for each ball: one line each
::

Is it slow to add up again and again? A T20 innings has about 125 throws. Adding 125 numbers takes less than a thousandth of a second. This idea has a name, **event sourcing**: the events are the truth, the numbers are only a view.

## Draw
::uml The classes
Match:hl@0,0 | - first, second: Innings | - maxBalls: int | - followers: List | + add(ball) | + correctLast(ball) | + follow(filter, target) | + result(): String
Innings:ok@1.7,0 | + team: String | - balls: List | + score(): Score | + runsByBatter(): Map
record Ball:new@1.7,1.7 | + batter: String | + kind: Kind | + runs: int
record Score@3,0 | + runs | + wickets | + balls
record Follower:new@0,1.9 | + wanted: Filter | + target
Match *--> 2 Innings
Innings *--> 0..* Ball
Innings ..> Score: works out
Match --> 0..* Follower: tells
::

::state The match knows its state from the two innings
s:start@0,0 | first innings@1.1,0 | second innings:hl@3,0 | over:ok@4.4,0
s > first innings
first innings > second innings: 10 wickets or no balls left
second innings > over: done, or more runs
::

> note: T20 and one-day differ in **one number**. That is data, not a pattern. Do not build three classes with an interface for it. When a kind of match has really different rules, you can still do it.

## Write
```java
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.*;

enum Kind { RUNS, WIDE, WICKET }

record Ball(String batter, Kind kind, int runs) {
    int worth() { return kind == Kind.WIDE ? runs + 1 : runs; }
    boolean counts() { return kind != Kind.WIDE; }
    String text() {
        return switch (kind) {
            case RUNS -> batter + " scores " + runs;
            case WIDE -> "wide";
            case WICKET -> batter + " is out";
        };
    }
}
record Score(int runs, int wickets, int balls) {
    String text() {
        return runs + "/" + wickets + " (" + balls / 6 + "." + balls % 6 + ")";
    }
}

class Innings {
    final String team;
    private final List<Ball> balls = new ArrayList<>();
    Innings(String team) { this.team = team; }

    void add(Ball b) { balls.add(b); }
    void correctLast(Ball b) { balls.set(balls.size() - 1, b); }
    boolean isEmpty() { return balls.isEmpty(); }

    Score score() {
        int runs = 0, wickets = 0, counted = 0;
        for (Ball b : balls) {
            runs += b.worth();
            if (b.kind() == Kind.WICKET) wickets++;
            if (b.counts()) counted++;
        }
        return new Score(runs, wickets, counted);
    }
    Map<String, Integer> runsByBatter() {
        Map<String, Integer> result = new TreeMap<>();
        for (Ball b : balls)
            if (b.counts()) result.merge(b.batter(), b.runs(), Integer::sum);
        return result;
    }
}
```
```python
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
from enum import Enum, auto
from threading import RLock

class Kind(Enum):
    RUNS = auto()
    WIDE = auto()
    WICKET = auto()

@dataclass(frozen=True)
class Ball:
    batter: str
    kind: Kind
    runs: int

    def worth(self) -> int:
        return self.runs + 1 if self.kind is Kind.WIDE else self.runs

    def counts(self) -> bool:
        return self.kind is not Kind.WIDE

    def text(self) -> str:
        if self.kind is Kind.RUNS:
            return f"{self.batter} scores {self.runs}"
        return "wide" if self.kind is Kind.WIDE else f"{self.batter} is out"

@dataclass(frozen=True)
class Score:
    runs: int
    wickets: int
    balls: int

    def text(self) -> str:
        return f"{self.runs}/{self.wickets} ({self.balls // 6}.{self.balls % 6})"

class Innings:
    def __init__(self, team: str) -> None:
        self.team = team
        self.balls: list[Ball] = []

    def score(self) -> Score:
        return Score(
            runs=sum(b.worth() for b in self.balls),
            wickets=sum(b.kind is Kind.WICKET for b in self.balls),
            balls=sum(b.counts() for b in self.balls))

    def runs_by_batter(self) -> dict[str, int]:
        result: Counter[str] = Counter()
        for b in self.balls:
            if b.counts():
                result[b.batter] += b.runs
        return dict(sorted(result.items()))
```

There is no field `runs` anywhere, only the method `score()`. Now the match. It decides which innings a ball belongs to, and tells the followers.

```java
record Follower(Predicate<Ball> wanted, Consumer<String> target) { }

class Match {
    private final Innings first, second;
    private final int maxBalls;
    private final List<Follower> followers = new CopyOnWriteArrayList<>();

    Match(String one, String two, int overs) {
        first = new Innings(one);
        second = new Innings(two);
        maxBalls = overs * 6;
    }
    void follow(Predicate<Ball> wanted, Consumer<String> target) {
        followers.add(new Follower(wanted, target));
    }
    void add(Ball b) {
        String news;
        synchronized (this) {
            if (isOver()) throw new IllegalStateException("the match is over");
            Innings now = isDone(first) ? second : first;
            now.add(b);
            news = now.team + " " + now.score().text() + ": " + b.text();
        }
        for (Follower f : followers) if (f.wanted().test(b)) f.target().accept(news);
    }
    synchronized void correctLast(Ball b) {
        (second.isEmpty() ? first : second).correctLast(b);
    }
    synchronized Score score(boolean ofFirst) { return (ofFirst ? first : second).score(); }
    synchronized Map<String, Integer> batters() { return first.runsByBatter(); }

    synchronized String result() {
        int a = first.score().runs(), b = second.score().runs();
        if (!isOver()) return "still playing";
        return a == b ? "a tie" : (a > b ? first.team : second.team) + " win";
    }
    private boolean isDone(Innings i) {
        return i.score().wickets() == 10 || i.score().balls() == maxBalls;
    }
    private boolean isOver() {
        return isDone(first)
            && (isDone(second) || second.score().runs() > first.score().runs());
    }
}
```
```python
Filter = Callable[[Ball], bool]
Target = Callable[[str], None]

class Match:
    def __init__(self, one: str, two: str, overs: int) -> None:
        self._first = Innings(one)
        self._second = Innings(two)
        self._max_balls = overs * 6
        self._followers: list[tuple[Filter, Target]] = []
        self._lock = RLock()

    def follow(self, wanted: Filter, target: Target) -> None:
        self._followers.append((wanted, target))

    def add(self, b: Ball) -> None:
        with self._lock:
            if self._is_over():
                raise ValueError("the match is over")
            now = self._second if self._is_done(self._first) else self._first
            now.balls.append(b)
            news = f"{now.team} {now.score().text()}: {b.text()}"
        for wanted, target in self._followers:
            if wanted(b):
                target(news)

    def correct_last(self, b: Ball) -> None:
        with self._lock:
            (self._second if self._second.balls else self._first).balls[-1] = b

    def score(self, of_first: bool) -> Score:
        with self._lock:
            return (self._first if of_first else self._second).score()

    def batters(self) -> dict[str, int]:
        with self._lock:
            return self._first.runs_by_batter()

    def result(self) -> str:
        with self._lock:
            a, b = self._first.score().runs, self._second.score().runs
            if not self._is_over():
                return "still playing"
            if a == b:
                return "a tie"
            return (self._first.team if a > b else self._second.team) + " win"

    def _is_done(self, i: Innings) -> bool:
        return i.score().wickets == 10 or i.score().balls == self._max_balls

    def _is_over(self) -> bool:
        return self._is_done(self._first) and (
            self._is_done(self._second)
            or self._second.score().runs > self._first.score().runs)
```

A tiny match with one over for each team. Dev follows only wickets and big hits. After the second ball the four is corrected to a six:

```java
Match m = new Match("Lions", "Tigers", 1);
m.follow(b -> b.kind() == Kind.WICKET || b.runs() >= 4, t -> System.out.println("  " + t));
m.add(new Ball("Anna", Kind.RUNS, 1));
m.add(new Ball("Ben", Kind.RUNS, 4));
m.correctLast(new Ball("Ben", Kind.RUNS, 6));
System.out.println("corrected: " + m.score(true).text());
m.add(new Ball("Ben", Kind.WIDE, 0));
m.add(new Ball("Ben", Kind.RUNS, 0));
m.add(new Ball("Ben", Kind.WICKET, 0));
m.add(new Ball("Eve", Kind.RUNS, 6));
m.add(new Ball("Eve", Kind.RUNS, 2));
for (var e : m.batters().entrySet()) System.out.println(e.getKey() + " " + e.getValue());
System.out.println("Lions " + m.score(true).text() + ", " + m.result());

for (int runs : new int[] { 6, 4, 1, 6 }) m.add(new Ball("Cara", Kind.RUNS, runs));
System.out.println("Tigers " + m.score(false).text() + ", " + m.result());
try { m.add(new Ball("Cara", Kind.RUNS, 1)); }
catch (IllegalStateException e) { System.out.println(e.getMessage()); }
```
```python
m = Match("Lions", "Tigers", 1)
m.follow(lambda b: b.kind is Kind.WICKET or b.runs >= 4, lambda t: print("  " + t))
m.add(Ball("Anna", Kind.RUNS, 1))
m.add(Ball("Ben", Kind.RUNS, 4))
m.correct_last(Ball("Ben", Kind.RUNS, 6))
print("corrected:", m.score(True).text())
m.add(Ball("Ben", Kind.WIDE, 0))
m.add(Ball("Ben", Kind.RUNS, 0))
m.add(Ball("Ben", Kind.WICKET, 0))
m.add(Ball("Eve", Kind.RUNS, 6))
m.add(Ball("Eve", Kind.RUNS, 2))
for name, runs in m.batters().items():
    print(name, runs)
print(f"Lions {m.score(True).text()}, {m.result()}")

for runs in (6, 4, 1, 6):
    m.add(Ball("Cara", Kind.RUNS, runs))
print(f"Tigers {m.score(False).text()}, {m.result()}")
try:
    m.add(Ball("Cara", Kind.RUNS, 1))
except ValueError as error:
    print(error)
```
```text
  Lions 5/0 (0.2): Ben scores 4
corrected: 7/0 (0.2)
  Lions 8/1 (0.4): Ben is out
  Lions 14/1 (0.5): Eve scores 6
Anna 1
Ben 6
Eve 8
Lions 16/1 (1.0), still playing
  Tigers 6/0 (0.1): Cara scores 6
  Tigers 10/0 (0.2): Cara scores 4
  Tigers 17/0 (0.4): Cara scores 6
Tigers 17/0 (0.4), Tigers win
the match is over
```

One replaced ball, and the score, the table of players and the end of the match are all right. No other line of code was needed for it.

## Change: a reader in the wrong moment
::lanes A phone asks while a wicket is written
x: 0, 1, 2, 3, 4
lane Ground :: 0-1 runs 12:ok; 2-3 wickets 2:ok
lane Phone :: 1-2 reads 12/1:hot
mark 2: a score that never existed
::

If runs and wickets are read one after the other, a phone can see a mix of old and new. Here `score()` works under the lock and gives back **one** finished object with all three numbers. It is a record, so nobody can change it later. Followers are told after the lock is free.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Table of the bowlers | one more field in `Ball`, one more view
{good} "Tell me at 50 runs of Anna" | the filter also sees the new state, not only the ball
{tcp} Matches over five days | a list of up to four innings, no limit of balls
{tcp} A million phones | keep the last `Score` ready and send it out, do not add up for each phone
{warm} Correct a ball from 5 minutes ago | every ball gets a number, replace by number
::

## How to say it
> "I store only what happened: a list of balls. Score, player table and text are worked out from this list, so a correction changes one ball and everything is right again. The match decides which innings a ball belongs to and tells the followers whose filter fits. Readers get one immutable score object, so they never see half a change."

## The official words
| They say | It means |
| **Commentary** | The text for each ball |
| **Scorecard** | The table with the runs of each player |
| **Append-only log** | A list that only grows at the end |
| **Observer pattern** | Followers hear about each ball they want |
| **Immutable snapshot** | One finished score object that nobody can change |
| **Single source of truth** | The list of balls. All numbers come from it |

!! Store the events, work out the numbers.
!! A correction replaces one event. No total is ever repaired by hand.
!! If kinds differ only in a number, use a number, not a pattern.

?? Why not keep a field runs and add to it?
It works until something is corrected. Then every number that depends on the ball must be repaired by hand. With the list of balls you replace one ball.
?? Is it not slow to add up all balls each time?
An innings has some hundred balls. Adding them takes far less than a millisecond. If a million readers ask, keep the last result ready.
?? What does the name event sourcing mean?
The events are stored and are the truth. The current state is worked out from them, like the balance from the lines of a bank book.
?? T20 has 20 overs, one-day has 50. Do you need the Strategy pattern?
No. Only a number differs, so the number is given to the match. A pattern is worth it when the behaviour differs.
?? How can a phone see 12/1 although the score was never 12/1?
It reads the runs after a change and the wickets before the change. One lock and one result object with all numbers prevent that.

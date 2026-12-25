title: Design an elevator system
sum: Several lifts, many buttons. Which lift comes, and in which order does it stop? One small calculation answers both questions.
words: elevator lift system dispatcher scheduling LOOK SCAN algorithm direction floor request strategy tick control hall call cabin low level design
code: lift lift
---
You stand on floor 5 and press "down". Two lifts are in the house. One of them comes, stops for other people on the way, and brings you down. This is one of the most asked design questions. It looks big, but it has only two real problems: **which lift** takes the call, and **in which order** a lift serves its stops.

> ex: A bus that does not turn around|A bus drives its line to the end, and only then back. If somebody at the stop behind it waves, the bus does not turn. It comes back later. That is not unfriendly, it is faster for everybody. A lift works like that bus: keep the direction as long as somebody wants to go further, then turn.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} How many lifts and floors? | "Two lifts, ten floors. Do not fix it." | a list of lifts, `top` as a value
{hot} Are the buttons on the floors "up" and "down"? | "Yes. Inside there are floor numbers." | a stop has a floor **and** a direction
{hot} Which lift comes? | "The one that is there soonest. The rule may change." | a strategy
{good} In which order are stops served? | "No running back and forth." | keep the direction
{tcp} Real motors? | "No, show me the logic." | time moves in steps: `tick()`
{warm} Weight, doors, fire alarm? | "Later." | leave out, name them
::

## The order of the stops
A lift stands on floor 3. People want to go to 5, 1, 6 and 2, in this order. If you serve them as they came, the lift runs like a dog between two people.

::plot Two ways to serve 5, 1, 6, 2
x: floors travelled
y: floor
xt: 0=0, 2=2, 6=6, 8=8, 11=11, 15=15
yt: 1=1, 2=2, 3=3, 5=5, 6=6
line as they came [hot]: 0 3, 2 5, 6 1, 11 6, 15 2
line like a bus [good]: 0 3, 2 5, 3 6, 7 2, 8 1
::

15 floors against 8. The bus way has a name: **LOOK**, because the lift looks if there is still somebody further on. If not, it turns.

## Draw: a stop and its distance
A person on floor 5 who wants to go down should not enter a lift that goes up. So a stop is a floor with a direction.

::uml Step 1: one lift
Lift:hl@0,0.3 | - floor: int | - direction: Direction | - stops: List | + add(stop) | + press(floor) | + way(stop): int | + tick(): String
record Stop:new@1.8,0 | + floor: int | + direction: Direction
enum Direction@1.8,1.1 | UP | DOWN | NONE
Lift --> 0..* Stop: must serve
Lift --> 1 Direction
Stop --> 1 Direction
::

The method `way(stop)` is the heart: *how many floors do I travel until I can serve this stop, if I do not turn before the end?* A lift on floor 4 on its way up, in a house with floors 0 to 9:

::bars way(stop) for a lift on 4, going up, top floor 9
7, up | on the way: 7 - 4 = 3 | 3 | good
7, down | up to 9, back to 7: 5 + 2 = 7 | 7 | warm
2, down | up to 9, down to 2: 5 + 7 = 12 | 12 | warm
2, up | up, down to 0, up to 2: 5 + 9 + 2 = 16 | 16 | hot
::

For a lift that goes down it is the same picture upside down. And now both problems are solved with this one number:

- **Next stop** of a lift: the stop with the smallest `way`.
- **Which lift** takes a call: the lift with the smallest `way` to it.

## Draw: the control
::uml Step 2: all lifts and the rule
Control:new@0,0.3 | - lifts: List | - choose: Chooser | + call(floor, direction): String | + press(lift, floor) | + tick(): String
Lift:dim@1.9,0 | + way(stop): int | + add(stop)
interface Chooser:new@1.9,1 | + choose(lifts, call): Lift
Soonest:new@3.5,0.6 | smallest way
FewestStops:new@3.5,1.4 | shortest list
Control *--> 1..* Lift
Control --> 1 Chooser: asks
Soonest ..|> Chooser
FewestStops ..|> Chooser
::

The people talk only to `Control`. The lifts do not know each other. So `Control` is a [mediator](mediator.html), and the choice of the lift is a [strategy](strategy.html).

::useq Somebody on floor 5 presses "down"
Anna:actor | c: Control | s: Soonest | a: Lift A | b: Lift B
0>1: call(5, DOWN)
1>2: choose(lifts, 5 down)
2>3: way(5 down)
3-->2: 5, stands on 0
2>4: way(5 down)
4-->2: 1, stands on 6
2-->1: Lift B
1>4: add(5 down)
4-->1: ok
1-->0: "B comes"
::

## Time in steps
Real lifts move by themselves. Many people therefore start a thread for each lift and call `sleep`. Then the test takes minutes, and no two runs are equal. Better: one method `tick()` is **one step of time**. In a real house a clock calls it every second. In a test you call it as fast as you like.

::state What one tick does
s:start@0,0 | stands:dim@1,0 | moves one floor:hl@2.6,0 | opens the doors:ok@4.2,0
s > stands
stands > moves one floor: a stop
moves one floor > moves one floor: not there yet
moves one floor > opens the doors: there
opens the doors > moves one floor: more stops
opens the doors > stands: no more stops
::

## Write
```java
import java.util.*;

enum Direction {
    UP(1), DOWN(-1), NONE(0);
    final int step;
    Direction(int step) { this.step = step; }
}
record Stop(int floor, Direction direction) { }

class Lift {
    final String name;
    private final int top;
    private final Set<Stop> stops = new LinkedHashSet<>();
    private int floor;
    private Direction direction = Direction.NONE;

    Lift(String name, int floor, int top) {
        this.name = name;
        this.floor = floor;
        this.top = top;
    }

    void add(Stop stop) { stops.add(stop); }
    void press(int target) {                              // a button inside the cabin
        if (target != floor)
            add(new Stop(target, target > floor ? Direction.UP : Direction.DOWN));
    }
    int way(Stop s) {
        int here = floor, there = s.floor();
        if (direction == Direction.NONE) return Math.abs(there - here);
        if (direction == Direction.DOWN) {                // turn the house upside down
            here = top - here;
            there = top - there;
        }
        if (s.direction() != direction) return (top - here) + (top - there);
        return there >= here ? there - here : 2 * top - here + there;
    }
    String tick() {
        if (stops.isEmpty()) {
            direction = Direction.NONE;
            return name + floor;
        }
        Stop next = Collections.min(stops, Comparator.comparingInt(this::way));
        if (next.floor() == floor) {
            stops.remove(next);
            direction = next.direction();
            return name + floor + "*";                    // * = doors open
        }
        direction = next.floor() > floor ? Direction.UP : Direction.DOWN;
        floor += direction.step;
        return name + floor;
    }
}
```
```python
from collections.abc import Callable
from dataclasses import dataclass
from enum import Enum
from threading import Lock

class Direction(Enum):
    UP = 1
    DOWN = -1
    NONE = 0

@dataclass(frozen=True)
class Stop:
    floor: int
    direction: Direction

class Lift:
    def __init__(self, name: str, floor: int, top: int) -> None:
        self.name = name
        self._floor = floor
        self._top = top
        self._direction = Direction.NONE
        self._stops: list[Stop] = []

    def add(self, stop: Stop) -> None:
        if stop not in self._stops:
            self._stops.append(stop)

    def press(self, target: int) -> None:  # a button inside the cabin
        if target != self._floor:
            up = target > self._floor
            self.add(Stop(target, Direction.UP if up else Direction.DOWN))

    def way(self, s: Stop) -> int:
        here, there, top = self._floor, s.floor, self._top
        if self._direction is Direction.NONE:
            return abs(there - here)
        if self._direction is Direction.DOWN:  # turn the house upside down
            here, there = top - here, top - there
        if s.direction is not self._direction:
            return (top - here) + (top - there)
        return there - here if there >= here else 2 * top - here + there

    def tick(self) -> str:
        if not self._stops:
            self._direction = Direction.NONE
            return f"{self.name}{self._floor}"
        next_stop = min(self._stops, key=self.way)
        if next_stop.floor == self._floor:
            self._stops.remove(next_stop)
            self._direction = next_stop.direction
            return f"{self.name}{self._floor}*"  # * = doors open
        up = next_stop.floor > self._floor
        self._direction = Direction.UP if up else Direction.DOWN
        self._floor += self._direction.value
        return f"{self.name}{self._floor}"
```

`way` treats a lift going down like a lift going up in a house that stands on its head. This saves half of the cases. The control is short, because the lifts do the work:

```java
interface Chooser { Lift choose(List<Lift> lifts, Stop call); }

class Control {
    private final List<Lift> lifts;
    private final Chooser chooser;
    Control(List<Lift> lifts, Chooser chooser) {
        this.lifts = lifts;
        this.chooser = chooser;
    }

    synchronized String call(int floor, Direction direction) {
        Stop stop = new Stop(floor, direction);
        Lift lift = chooser.choose(lifts, stop);
        lift.add(stop);
        return lift.name + " comes";
    }
    synchronized void press(String name, int floor) {
        for (Lift x : lifts) if (x.name.equals(name)) x.press(floor);
    }
    synchronized String tick() {
        StringJoiner line = new StringJoiner(" ");
        for (Lift x : lifts) line.add(x.tick());
        return line.toString();
    }
}

Chooser soonest = (lifts, call) ->
    Collections.min(lifts, Comparator.comparingInt((Lift x) -> x.way(call)));
Control c = new Control(List.of(new Lift("A", 0, 9), new Lift("B", 6, 9)), soonest);

System.out.println("5 down: " + c.call(5, Direction.DOWN));
System.out.println("2 up:   " + c.call(2, Direction.UP));
System.out.println(c.tick() + " | " + c.tick());
c.press("B", 1);
System.out.println(c.tick());
c.press("A", 8);
System.out.println("4 up:   " + c.call(4, Direction.UP));
System.out.println("7 down: " + c.call(7, Direction.DOWN));
for (int i = 0; i < 2; i++) {
    StringJoiner line = new StringJoiner(" | ");
    for (int t = 0; t < 5; t++) line.add(c.tick());
    System.out.println(line);
}
```
```python
Chooser = Callable[[list[Lift], Stop], Lift]

class Control:
    def __init__(self, lifts: list[Lift], choose: Chooser) -> None:
        self._lifts = lifts
        self._choose = choose
        self._lock = Lock()

    def call(self, floor: int, direction: Direction) -> str:
        with self._lock:
            stop = Stop(floor, direction)
            lift = self._choose(self._lifts, stop)
            lift.add(stop)
            return f"{lift.name} comes"

    def press(self, name: str, floor: int) -> None:
        with self._lock:
            for x in self._lifts:
                if x.name == name:
                    x.press(floor)

    def tick(self) -> str:
        with self._lock:
            return " ".join(x.tick() for x in self._lifts)

def soonest(lifts: list[Lift], call: Stop) -> Lift:
    return min(lifts, key=lambda x: x.way(call))

c = Control([Lift("A", 0, 9), Lift("B", 6, 9)], soonest)

print("5 down:", c.call(5, Direction.DOWN))
print("2 up:  ", c.call(2, Direction.UP))
print(c.tick(), "|", c.tick())
c.press("B", 1)
print(c.tick())
c.press("A", 8)
print("4 up:  ", c.call(4, Direction.UP))
print("7 down:", c.call(7, Direction.DOWN))
for _ in range(2):
    print(" | ".join(c.tick() for _ in range(5)))
```
```text
5 down: B comes
2 up:   A comes
A1 B5 | A2 B5*
A2* B4
4 up:   A comes
7 down: A comes
A3 B3 | A4 B2 | A4* B1 | A5 B1* | A6 B1
A7 B1 | A8 B1 | A8* B1 | A7 B1 | A7* B1
```

Each pair is the floor after one tick, a star means open doors. Look at lift A at the end: it passes floor 7 on the way up **without** stopping, because that person wants to go down. It opens at 8, turns, and then opens at 7.

## Change: threads
Buttons are pressed at any moment, while the clock calls `tick`. If a button adds a stop just when `tick` looks through the stops, the list changes under its feet. Also "choose a lift, then add the stop" must be one step. All three methods of the control take the same lock. They calculate for microseconds, nobody waits.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Another rule in the morning | hand in another `Chooser`: many people start on floor 0, so send empty lifts there
{tcp} The lift is full | `way` answers "very far" while the weight sensor says full, inner stops still work
{tcp} Fire alarm | a method `emergency()`: clear all stops, add floor 0, refuse calls
{tcp} One lift is broken | take it out of the list, and give its outside calls to the others
{tcp} Show the floor on a display | listeners that hear each move, see [Observer](observer.html)
::

## How to say it
> "A stop is a floor with a direction. Each lift can say how far a stop is if it keeps its direction. With this number the lift finds its next stop, and the control finds the best lift. That is the LOOK way: go on while somebody is ahead, then turn. The choosing rule is a strategy. Time is a tick, so I can test without waiting."

## The official words
| They say | It means |
| **Dispatcher** | The part that chooses the lift, here `Control` |
| **Scheduling algorithm** | The rule for the order of the stops |
| **SCAN** | A relative of LOOK: it always goes to the last floor before it turns |
| **Hall call, car call** | A button on the floor, and a button inside the lift |
| **FCFS (first come, first served)** | Serving the calls in the order in which they came |
| **Starvation** | One person waits for ever, because others always come first |

!! A lift works like a bus: keep the direction, turn when nobody is ahead.
!! One calculation, way(stop), finds the next stop and the best lift.
!! Do not sleep in the logic. A tick is one step of time, and a clock from outside calls it.

?? Why does a stop need a direction?
Somebody who wants to go down should not get into a lift that goes up. The lift passes and comes back.
?? What does LOOK mean?
The lift keeps its direction as long as there are stops ahead. When there are none, it turns.
?? How does the control choose a lift?
It asks a chooser. The default takes the lift with the smallest way to the call, seen in its current direction.
?? Why is tick better than a thread with sleep for each lift?
Tests run at once and always give the same result. In the real house a clock calls tick every second.
?? What has to happen in one step under the lock?
Choosing the lift and adding the stop to it. Also the tick must not run while a stop is being added.

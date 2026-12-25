title: A complete mock interview, word for word
sum: 45 minutes about a car wash, with every question, every answer, the drawing, the code, and what the interviewer thinks.
words: mock interview dialogue example transcript car wash practice follow up questions feedback model answer script
code: wash wash
---
Here is a whole interview from "hello" to "thank you". The question is one you probably have not seen: **a car wash**. Read it once like a theatre play. Then cover the answers and play the second person yourself, aloud.

> ex: Learning to dance|You can read ten books about dancing. But one evening of watching a good pair shows you more: when they lead, when they wait, what they do after a wrong step. Watch this pair. It also makes a wrong step, on purpose.

::lanes What happens when
x: 0 min, 5 min, 10 min, 18 min, 38 min, 45 min
lane You :: 0-1 ask:ok; 1-2 name:ok; 2-3 draw:ok; 3-4 write:hot; 4-5 change:warm
::

## Minute 0 to 5: ask
**Interviewer:** Hello! Today I would like you to design the software for a car wash.

**You:** Nice. Let me repeat it in my words. Cars come, the driver chooses a program, pays, and the car is washed. Is that the main story?

**Interviewer:** Yes.

::seq The questions
You | Interviewer
0>1: How many cars at the same time?
1>0: Two lanes.
0>1: If both are busy, is there a queue?
1>0: Yes, one queue for both.
0>1: Which programs are there?
1>0: Basic, Plus, Wax.
0>1: Is the price fixed?
1>0: Before 10 o'clock 20 percent less.
0>1: How does the driver know when it is their turn?
1>0: A display shows plate and lane.
0>1: No bookings, no customer cards?
1>0: Right, leave them out.
::

**You:** *(writes on the board)* Two lanes, one queue, three programs, a price rule, a display. Not in: bookings, cards, real machines. Good for you?

> note: Why this is good|Six short questions, and the answers are on the board. The question "is the price fixed?" found a rule that will change. And you have written down what is **not** in.

## Minute 5 to 10: name
**You:** Things with data and behaviour: a **lane**, which is free or busy. And the **car wash** itself, which knows the lanes and the queue. The programs are a fixed list with minutes and price, so an enum. What do I write down when a car meets the car wash? A **ticket**: number, plate, program.

**Interviewer:** Is the car not a class?

**You:** For us it is only a number plate. If we had to know the height, it would become one.

::cells Sorted in one minute
row class: CarWash:hot, Lane:hot
row record: Ticket:ok
row enum: Program:new
row only a text: car, driver, display
::

## Minute 10 to 18: draw
**You:** I start with the lane, because there the wash happens.

::uml What stands on the board after 18 minutes
CarWash:hl@0,0.4 | - lanes: List | - waiting: Queue | + arrive(plate, p, now): Ticket | + laneDone(number) | - callNext()
Lane@1.9,0 | - number: int | - ticket: Ticket or nothing | + isFree(): boolean | + start(t) | + finish(): Ticket
record Ticket@3.6,0 | + number: int | + plate: String | + program: Program
interface PriceRule:new@1.9,1.4 | + cents(program, time): int
interface Display:new@3.6,1.4 | + show(text)
CarWash *--> 2 Lane
CarWash --> 0..* Ticket: waiting
CarWash --> PriceRule: asks
CarWash --> Display: tells
Lane --> 0..1 Ticket: washes
::

**You:** The lanes belong to the car wash, so a filled diamond. Price and display are behind interfaces. You said the price has a rule for the morning, and the display is hardware that I do not know yet.

**Interviewer:** Why does `laneDone` belong to the car wash and not to the lane?

**You:** The lane only knows itself. When it is free, somebody must look at the queue. Only the car wash knows both. Let me walk through it.

::useq The story: the third car has to wait
Cara:actor | w: CarWash | l: Lane 1 | d: Display
0>1: arrive("C", BASIC, 10:06)
1>1: both lanes busy: into the queue
1-->0: ticket 3
2>>1: laneDone(1)
1>1: callNext()
1>2: start(ticket 3)
2-->1: ok
1>3: show("C to lane 1")
3-->1: ok
::

## Minute 18 to 38: write
**You:** I write the lane first, then the car wash. I say aloud what I do, stop me at any time.

```java
import java.time.LocalTime;
import java.util.*;
import java.util.function.Consumer;

enum Program {
    BASIC(5, 800), PLUS(8, 1200), WAX(12, 1700);
    final int minutes, cents;
    Program(int minutes, int cents) { this.minutes = minutes; this.cents = cents; }
}
record Ticket(int number, String plate, Program program, int cents) { }

interface PriceRule { int cents(Program p, LocalTime now); }

class Lane {
    final int number;
    private Ticket ticket;                                // null = free
    Lane(int number) { this.number = number; }

    boolean isFree() { return ticket == null; }
    void start(Ticket t) {
        if (!isFree()) throw new IllegalStateException("lane " + number + " is busy");
        ticket = t;
    }
    Ticket finish() {
        if (isFree()) throw new IllegalStateException("lane " + number + " is empty");
        Ticket done = ticket;
        ticket = null;
        return done;
    }
}
```
```python
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass
from datetime import time
from enum import Enum
from threading import Lock

class Program(Enum):
    BASIC = (5, 800)  # minutes, cents
    PLUS = (8, 1200)
    WAX = (12, 1700)

    def __init__(self, minutes: int, cents: int) -> None:
        self.minutes = minutes
        self.cents = cents

@dataclass(frozen=True)
class Ticket:
    number: int
    plate: str
    program: Program
    cents: int

PriceRule = Callable[[Program, time], int]

class Lane:
    def __init__(self, number: int) -> None:
        self.number = number
        self._ticket: Ticket | None = None  # None = free

    def is_free(self) -> bool:
        return self._ticket is None

    def start(self, t: Ticket) -> None:
        if not self.is_free():
            raise RuntimeError(f"lane {self.number} is busy")
        self._ticket = t

    def finish(self) -> Ticket:
        if self._ticket is None:
            raise RuntimeError(f"lane {self.number} is empty")
        done, self._ticket = self._ticket, None
        return done
```

**You:** Now the car wash. When a car arrives, I look for a free lane. If there is one, the car drives in. If not, it goes into the queue.

**Interviewer:** And if a lane becomes free at that moment, but somebody is already waiting?

**You:** Oh. Then the new car could jump the queue. Thank you. I change it: **every** car goes into the queue first, and then I call `callNext`. So only one place puts cars into lanes.

**Interviewer:** *(writes: takes a hint well)*

```java
class CarWash {
    private final List<Lane> lanes;
    private final Deque<Ticket> waiting = new ArrayDeque<>();
    private final PriceRule price;
    private final Consumer<String> display;
    private int lastNumber = 0;

    CarWash(int laneCount, PriceRule price, Consumer<String> display) {
        lanes = new ArrayList<>();
        for (int i = 1; i <= laneCount; i++) lanes.add(new Lane(i));
        this.price = price;
        this.display = display;
    }
    synchronized Ticket arrive(String plate, Program p, LocalTime now) {
        Ticket t = new Ticket(++lastNumber, plate, p, price.cents(p, now));
        waiting.addLast(t);
        callNext();
        return t;
    }
    synchronized void laneDone(int number) {
        lanes.get(number - 1).finish();
        callNext();
    }
    private void callNext() {                             // the only place that fills lanes
        for (Lane lane : lanes) {
            if (lane.isFree() && !waiting.isEmpty()) {
                Ticket t = waiting.pollFirst();
                lane.start(t);
                display.accept(t.plate() + " to lane " + lane.number);
            }
        }
    }
}

PriceRule morning = (p, now) -> now.getHour() < 10 ? p.cents * 80 / 100 : p.cents;
CarWash wash = new CarWash(2, morning, text -> System.out.println("[display] " + text));

Ticket a = wash.arrive("A", Program.WAX, LocalTime.of(9, 50));
System.out.println("A pays " + a.cents());
Ticket b = wash.arrive("B", Program.PLUS, LocalTime.of(10, 5));
System.out.println("B pays " + b.cents());
Ticket c = wash.arrive("C", Program.BASIC, LocalTime.of(10, 6));
System.out.println("C has ticket " + c.number());
wash.laneDone(2);
wash.laneDone(1);
try { wash.laneDone(1); }
catch (IllegalStateException e) { System.out.println("error: " + e.getMessage()); }
```
```python
class CarWash:
    def __init__(self, lane_count: int, price: PriceRule,
                 display: Callable[[str], None]) -> None:
        self._lanes = [Lane(i) for i in range(1, lane_count + 1)]
        self._waiting: deque[Ticket] = deque()
        self._price = price
        self._display = display
        self._last_number = 0
        self._lock = Lock()

    def arrive(self, plate: str, p: Program, now: time) -> Ticket:
        with self._lock:
            self._last_number += 1
            t = Ticket(self._last_number, plate, p, self._price(p, now))
            self._waiting.append(t)
            self._call_next()
            return t

    def lane_done(self, number: int) -> None:
        with self._lock:
            self._lanes[number - 1].finish()
            self._call_next()

    def _call_next(self) -> None:  # the only place that fills lanes
        for lane in self._lanes:
            if lane.is_free() and self._waiting:
                t = self._waiting.popleft()
                lane.start(t)
                self._display(f"{t.plate} to lane {lane.number}")

def morning(p: Program, now: time) -> int:
    return p.cents * 80 // 100 if now.hour < 10 else p.cents

wash = CarWash(2, morning, lambda text: print(f"[display] {text}"))
a = wash.arrive("A", Program.WAX, time(9, 50))
print(f"A pays {a.cents}")
b = wash.arrive("B", Program.PLUS, time(10, 5))
print(f"B pays {b.cents}")
c = wash.arrive("C", Program.BASIC, time(10, 6))
print(f"C has ticket {c.number}")
wash.lane_done(2)
wash.lane_done(1)
try:
    wash.lane_done(1)
except RuntimeError as e:
    print(f"error: {e}")
```
```text
[display] A to lane 1
A pays 1360
[display] B to lane 2
B pays 1200
C has ticket 3
[display] C to lane 2
error: lane 1 is empty
```

> note: The wrong step|That was the mistake on purpose. Look at the reaction: no long defence. The candidate thanks, fixes it, and says what was wrong. For the interviewer this is a **good** sign, because daily work is like that.

## Minute 38 to 45: change
**Interviewer:** Two drivers press the button at the two terminals at the same moment. What happens?

**You:** `arrive` changes the queue, the number and the lanes. All three belong together, so I have one lock for the whole car wash, that is the `synchronized`. The lock is only held for microseconds. The washing itself, ten minutes, happens outside.

**Interviewer:** Lane 1 breaks while a car is in it.

::flow The broken lane
Lane 1 broken:bad@0,0 | take the ticket out:s@1.6,0 | to the FRONT of the queue:hl@3.3,0
mark the lane as closed:s@1.6,1 | callNext:ok@3.3,1
Lane 1 broken > take the ticket out
take the ticket out > to the FRONT of the queue
Lane 1 broken > mark the lane as closed
to the FRONT of the queue > callNext
::

**You:** The lane needs a third state: free, busy, **closed**. The ticket goes back to the *front* of the queue, not to the end, because this driver was first. Then I call `callNext` as always. My queue can take from both sides, so it is one line.

**Interviewer:** And if members should get their tenth wash for free?

**You:** That is a new price rule. But then the rule must know the customer. So I would give it the ticket instead of only the program. Everything else stays.

**Interviewer:** Thank you, that was good. Do you have a question for me?

**You:** Yes. How do you decide in your team when a design is good enough?

## What the interviewer wrote down
::stack Notes after the interview
cols: point | note | why
{good} Understands the task | strong | asked for lanes, queue, price, display, wrote down what is out
{good} Design | strong | two small classes, clear jobs, price behind an interface
{good} Code | strong | runs, short, one place that fills the lanes
{good} Talking | strong | said each step aloud, reacted well to a hint
{tcp} Threads | good | right lock, clear reason
{warm} Tests | not shown | could have said how to test it
::

## The same interview, three weaker ways
::stack What loses points
cols: moment | weak | better
{hot} Minute 1 | "OK" and draws for ten minutes in silence | asks six questions
{hot} Minute 12 | classes `Car`, `Driver`, `Terminal`, `Button`, `Water` | only what has behaviour
{hot} Minute 40 | "I would use Kafka and Redis for that" | names the lock and the exact place
::

## Now you
Take a friend or a phone that records you. Choose one of these small questions that are not in this course: **a bakery with numbers**, **a ski rental**, **a school cafeteria**, **a photo booth**. Set the clock to 45 minutes. Afterwards ask yourself:

::steps Five questions after each mock
Did I ask at least five questions? | and write the answers down | ask
Did I start with the class in the middle? | not with the user | name
Can somebody else read my drawing? | numbers at the lines | draw
Does the main story run? | without open ends | write
Did I name the place where two threads meet? | in one sentence | change
::

!! The interview is a conversation: ask, repeat, write down, explain each step.
!! A hint from the interviewer is a gift. Take it, fix it, say why.
!! One place for one job, for example callNext as the only method that fills lanes.

?? Why does every car go into the queue first, even if a lane is free?
Then there is only one place that fills lanes, and no new car can jump the queue.
?? Why is the car not a class here?
We only need its number plate. It has no behaviour and no other data in this task.
?? What does a good candidate do after a hint about a mistake?
They thank, fix it, and explain what was wrong. They do not defend it.
?? A lane breaks. Where does the ticket go?
To the front of the queue, because this driver was served before the others.
?? Why is one lock for the whole car wash fine here?
The steps inside it take only microseconds, and queue, number and lanes must change together. The washing itself is outside the lock.

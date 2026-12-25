title: Machine coding: 90 minutes, one running program
sum: You get a page of text and must hand in code that runs. The order of work, the skeleton, a command reader and small tests.
words: machine coding round working code 90 minutes skeleton driver demo input commands validation tests project structure folders packages time management take home
code: shop shop shop
---
In a *machine coding* round you do not talk about a design, you **build** it. You get one page of text, 60 to 120 minutes, and your own editor. At the end the program must **run**. A beautiful design that does not start gets no points.

> ex: Cooking for guests at eight o'clock|The guests come at eight. A good cook first makes something that can be eaten, soup and bread, at half past seven. Then the main dish, then the flowers on the table. A bad cook starts with the flowers. At eight there are flowers.

## What the task looks like
Here is a small one. We use the bicycle shop again, so that you can look only at the way of working.

> note: The task|Write a program for a bicycle repair shop. It reads commands, one per line. `BRING Anna TYRE BRAKES` opens an order and prints its number. `NEXT` gives the oldest waiting order to a mechanic. `DONE 1` marks it as ready. `PICKUP 1` prints the price in cents. Unknown commands or wrong steps print an error, and the program goes on. Prices: a minute costs 60 cents. Tyre 20 min and 1500 cents of parts, brakes 15 and 800, chain 25 and 2200. **Good structure is part of the result.**

Read it **twice**. Underline the commands, the numbers, and every "must".

::note What the underlined words tell you
BRING Anna TYRE BRAKES opens an order || a command: what goes in, what is printed
A minute costs 60 cents || a number: becomes a constant with a name
Wrong steps print an error, and the program goes on || an error rule: catch errors in one place
Good structure is part of the result || several small classes, not one long main
::

Then ask: input from a file or the keyboard? May I use the standard library? Are there hidden tests?

## The clock
::lanes 90 minutes. After 45 the main story runs
x: 0 min, 15 min, 30 min, 45 min, 60 min, 75 min, 90 min
lane Think :: 0-1 read, sketch:warm
lane Main story :: 1-3 main story runs:ok
lane Rest :: 3-4.5 all commands, errors:ok
lane Finish :: 4.5-6 tests, clean up:dim
mark 3: it runs!
::

The most important line in this picture is the one at 45. From then on you **always have something to show**. Every later step is a small improvement of a program that runs.

::plot What you could show if time were over now
x: minutes
y: finished
xt: 0=0, 15=15, 30=30, 45=45, 60=60, 75=75, 90=90
yt: 0=nothing, 50=main story, 100=all
line main story first [good]: 0 0, 30 5, 45 50, 60 72, 75 88, 90 100
line everything at once [hot]: 0 0, 30 0, 60 0, 80 5, 90 45
::

## Minute 0 to 15: a sketch, not a painting
On paper: five class names, three lines, the main methods. No tool, no colours.

::uml Enough for a start
Commands:new@0,0 | + run(line): String
Workshop:hl@1.7,0 | - orders: Map | - waiting: Queue | + bring(...) | + next() | + done(id) | + pickUp(id)
RepairOrder@3.4,0 | - jobs: List | - status: Status | + price(): int
Commands --> Workshop: calls
Workshop *--> 0..* RepairOrder
::

Notice the class `Commands`. **Reading text and running the shop are two jobs.** The workshop never sees a line of text. So you can test it without any input.

## Minute 15 to 45: the main story
Start with the inner classes, they need nobody else. Compile every few minutes. This is the inside of the shop:

```java
import java.util.*;

enum Job {
    TYRE(20, 1500), BRAKES(15, 800), CHAIN(25, 2200);
    static final int CENTS_PER_MINUTE = 60;
    private final int minutes, parts;
    Job(int minutes, int parts) { this.minutes = minutes; this.parts = parts; }
    int price() { return minutes * CENTS_PER_MINUTE + parts; }
}
enum Status { WAITING, IN_REPAIR, READY, PICKED_UP }

/** Everything the user may do wrong. The message is shown to the user. */
class ShopException extends RuntimeException {
    ShopException(String message) { super(message); }
}

class RepairOrder {
    private final int id;
    private final List<Job> jobs;
    private Status status = Status.WAITING;
    RepairOrder(int id, List<Job> jobs) { this.id = id; this.jobs = List.copyOf(jobs); }

    int id() { return id; }
    int price() { return jobs.stream().mapToInt(Job::price).sum(); }
    void move(Status from, Status to) {
        if (status != from) throw new ShopException("order " + id + " is " + status);
        status = to;
    }
}

class Workshop {
    private final Map<Integer, RepairOrder> orders = new HashMap<>();
    private final Deque<RepairOrder> waiting = new ArrayDeque<>();

    int bring(List<Job> jobs) {
        if (jobs.isEmpty()) throw new ShopException("no job given");
        RepairOrder order = new RepairOrder(orders.size() + 1, jobs);
        orders.put(order.id(), order);
        waiting.add(order);
        return order.id();
    }
    int next() {
        if (waiting.isEmpty()) throw new ShopException("nothing to do");
        RepairOrder order = waiting.poll();
        order.move(Status.WAITING, Status.IN_REPAIR);
        return order.id();
    }
    void done(int id) { find(id).move(Status.IN_REPAIR, Status.READY); }
    int pickUp(int id) {
        find(id).move(Status.READY, Status.PICKED_UP);
        return find(id).price();
    }
    private RepairOrder find(int id) {
        if (!orders.containsKey(id)) throw new ShopException("no order " + id);
        return orders.get(id);
    }
}
```
```python
from collections import deque
from enum import Enum, auto
from typing import Final

CENTS_PER_MINUTE: Final = 60

class Job(Enum):
    TYRE = (20, 1500)  # minutes, parts in cents
    BRAKES = (15, 800)
    CHAIN = (25, 2200)

    def price(self) -> int:
        minutes, parts = self.value
        return minutes * CENTS_PER_MINUTE + parts

class Status(Enum):
    WAITING = auto()
    IN_REPAIR = auto()
    READY = auto()
    PICKED_UP = auto()

class ShopError(Exception):
    """Everything the user may do wrong. The message is shown to the user."""

class RepairOrder:
    def __init__(self, order_id: int, jobs: list[Job]) -> None:
        self.id = order_id
        self._jobs = tuple(jobs)
        self._status = Status.WAITING

    def price(self) -> int:
        return sum(job.price() for job in self._jobs)

    def move(self, old: Status, new: Status) -> None:
        if self._status is not old:
            raise ShopError(f"order {self.id} is {self._status.name}")
        self._status = new

class Workshop:
    def __init__(self) -> None:
        self._orders: dict[int, RepairOrder] = {}
        self._waiting: deque[RepairOrder] = deque()

    def bring(self, jobs: list[Job]) -> int:
        if not jobs:
            raise ShopError("no job given")
        order = RepairOrder(len(self._orders) + 1, jobs)
        self._orders[order.id] = order
        self._waiting.append(order)
        return order.id

    def next(self) -> int:
        if not self._waiting:
            raise ShopError("nothing to do")
        order = self._waiting.popleft()
        order.move(Status.WAITING, Status.IN_REPAIR)
        return order.id

    def done(self, order_id: int) -> None:
        self._find(order_id).move(Status.IN_REPAIR, Status.READY)

    def pick_up(self, order_id: int) -> int:
        self._find(order_id).move(Status.READY, Status.PICKED_UP)
        return self._find(order_id).price()

    def _find(self, order_id: int) -> RepairOrder:
        if order_id not in self._orders:
            raise ShopError(f"no order {order_id}")
        return self._orders[order_id]
```

## The door: one class for all commands
It cuts the line into words, calls the shop, and turns errors into text. **All** errors are caught here, in one place.

```java
class Commands {
    private final Workshop shop;
    Commands(Workshop shop) { this.shop = shop; }

    String run(String line) {
        String[] w = line.trim().split("\\s+");
        try {
            return switch (w[0]) {
                case "BRING" -> "order " + shop.bring(jobs(w));
                case "NEXT" -> "repair order " + shop.next();
                case "DONE" -> { shop.done(number(w)); yield "ready"; }
                case "PICKUP" -> "pay " + shop.pickUp(number(w));
                default -> "error: unknown command " + w[0];
            };
        } catch (ShopException e) { return "error: " + e.getMessage(); }
    }
    private List<Job> jobs(String[] w) {                  // BRING Anna TYRE BRAKES
        List<Job> jobs = new ArrayList<>();
        for (int i = 2; i < w.length; i++) {
            try { jobs.add(Job.valueOf(w[i])); }
            catch (IllegalArgumentException e) {
                throw new ShopException("unknown job " + w[i]);
            }
        }
        return jobs;
    }
    private int number(String[] w) {
        try { return Integer.parseInt(w[1]); }
        catch (RuntimeException e) { throw new ShopException("a number is missing"); }
    }
}
```
```python
class Commands:
    def __init__(self, shop: Workshop) -> None:
        self._shop = shop

    def run(self, line: str) -> str:
        words = line.split()
        try:
            match words:
                case ["BRING", _, *names]:
                    return f"order {self._shop.bring(self._jobs(names))}"
                case ["NEXT"]:
                    return f"repair order {self._shop.next()}"
                case ["DONE", *rest]:
                    self._shop.done(self._number(rest))
                    return "ready"
                case ["PICKUP", *rest]:
                    return f"pay {self._shop.pick_up(self._number(rest))}"
                case _:
                    return f"error: unknown command {words[0]}"
        except ShopError as e:
            return f"error: {e}"

    def _jobs(self, names: list[str]) -> list[Job]:
        for name in names:
            if name not in Job.__members__:
                raise ShopError(f"unknown job {name}")
        return [Job[name] for name in names]

    def _number(self, rest: list[str]) -> int:
        if not rest or not rest[0].isdigit():
            raise ShopError("a number is missing")
        return int(rest[0])
```

::useq A wrong step: the error becomes one line of text
in: main | c: Commands | s: Workshop | o: RepairOrder
0>1: run("PICKUP 1")
1>2: pickUp(1)
2>3: move(READY, PICKED_UP)
3-->2: ShopException
2-->1: ShopException
1-->0: "error: order 1 is WAITING"
0: the program goes on
::

## Minute 45 to 75: errors, then tests
Write the demo so that it shows the good way **and** the errors. The text of the task gives you the list.

```java
Commands commands = new Commands(new Workshop());
List<String> script = List.of("BRING Anna TYRE BRAKES", "BRING Ben LAMP", "PICKUP 1",
        "NEXT", "NEXT", "DONE 1", "PICKUP 1", "PICKUP 7", "DONE", "FLY");
for (String line : script) System.out.println(line + " -> " + commands.run(line));

Workshop shop = new Workshop();                           // a small test without any text
int id = shop.bring(List.of(Job.CHAIN));
shop.next();
shop.done(id);
System.out.println("test price: " + (shop.pickUp(id) == 3700 ? "ok" : "WRONG"));
```
```python
commands = Commands(Workshop())
script = ["BRING Anna TYRE BRAKES", "BRING Ben LAMP", "PICKUP 1",
          "NEXT", "NEXT", "DONE 1", "PICKUP 1", "PICKUP 7", "DONE", "FLY"]
for line in script:
    print(f"{line} -> {commands.run(line)}")

shop = Workshop()  # a small test without any text
order_id = shop.bring([Job.CHAIN])
shop.next()
shop.done(order_id)
print(f"test price: {'ok' if shop.pick_up(order_id) == 3700 else 'WRONG'}")
```
```text
BRING Anna TYRE BRAKES -> order 1
BRING Ben LAMP -> error: unknown job LAMP
PICKUP 1 -> error: order 1 is WAITING
NEXT -> repair order 1
NEXT -> error: nothing to do
DONE 1 -> ready
PICKUP 1 -> pay 4400
PICKUP 7 -> error: no order 7
DONE -> error: a number is missing
FLY -> error: unknown command FLY
test price: ok
```

In the real program, `main` reads the lines from the keyboard or a file and gives each to `commands.run`. This is three lines long, because all work is elsewhere.

## Where the files go
::tree A simple structure is enough
bike-shop
  model
    Job, Status, RepairOrder
  service
    Workshop
  cli
    Commands
  Main
  test
    WorkshopTest
  README
::

The README has five lines: how to start it, what it can do, what you left out, what you would do next. It is read **first**.

## What counts
::stack The usual list of points
cols: point | you get it when | you lose it when
{hot} It runs | the examples of the task work | it does not compile
{hot} Correct | errors are handled too | a wrong number stops the program
{tcp} Structure | reading, rules and data are separate | one class with 400 lines
{tcp} Names | `pickUp`, `waiting` | `proc2`, `lst`
{good} Easy to extend | a new job is one line | a new job needs changes in five places
{good} Tests | two or three small ones | none
::

> warn: The four time thieves|**1.** Drawing for 30 minutes. **2.** Starting with a real database or a web page that nobody asked for. **3.** Patterns "for later". **4.** Searching one error for 20 minutes at the end, because nothing was compiled before. Compile early, run early.

> tip: Prepare the evening before|Have an empty project ready with a main method, a test, and a folder structure that starts with one key. In an online editor, practise writing without automatic help. And learn by heart how your language reads lines, splits text and sorts.

## The official words
| They say | It means |
| **Driver** | The part that starts the program and shows the demo |
| **Parsing** | Cutting a line of text into words and numbers |
| **Validation** | Checking the input before it is used |
| **Unit test** | A small program that checks one class |
| **Take-home task** | The same at home, with hours or days instead of 90 minutes |
| **Extensible** | A new kind of job is one line, not five changes |

!! A running small program beats a large one that does not start.
!! Main story first, then errors, then tests, then beauty.
!! Keep reading commands apart from the rules, and catch all user errors in one place.

?? What must be true after half of the time?
The main story runs from start to end, so that you always have something to show.
?? Why is the command reader a class of its own?
Reading text and running the shop are two different jobs. The shop can then be tested without any text.
?? Where are the errors caught?
In one place, at the door: the class `Commands` turns them into a line of text, and the program goes on.
?? What belongs in the README?
How to start the program, what it can do, what was left out and what you would do next.
?? Name two time thieves.
For example: drawing too long, a database nobody asked for, patterns for later, compiling only at the end.

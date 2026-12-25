title: One recipe for every design question
sum: Ask, name, draw, write, change. Five steps that work for a parking lot as well as for a chess game, shown on one example.
words: approach object oriented design interview steps how do i start requirements classes diagram framework recipe families of questions checklist strategy
code: shop shop
---
There are hundreds of design questions, but you do not have to learn hundreds of answers. The way to the answer is always the same. This lesson gives you a recipe of five steps and walks through it with one example: **a repair shop for bicycles**.

> ex: A doctor with a new patient|A doctor has never seen this person before, and is still not nervous. Ask, examine, name the illness, give a medicine, talk about "what if it does not help". The order is always the same, only the content changes. You need such an order too.

::steps Five words to remember
Ask | what is in, what is out, how many at once | 5 min
Name | the things, their data, their fixed lists | 5 min
Draw | boxes, lines, the main methods | 8 min
Write | the code of the main story | 20 min
Change | two people at once, new wishes | 7 min
::

The short plan with the clock is in [The 45 minutes](interview-45-minutes.html). Here you see **how** to do each step.

## Step 1: Ask
The interviewer says: "Design the software for a bicycle repair shop." That is all. They *want* you to ask. These six questions fit nearly every task:

::stack Six questions that always work
cols: question | you ask | the answer here
{tcp} Who uses it? | "Customers, mechanics, anybody else?" | both
{tcp} What is the main story? | "Bring a bike, repair, pick up, pay?" | yes, exactly
{tcp} What kinds are there? | "Which repairs are there?" | tyre, brakes, chain
{tcp} What does it cost? | "Fixed prices, or by time?" | minutes and parts, members pay less
{tcp} What can go wrong? | "Pick up before it is ready?" | must be refused
{hot} How many at once? | "Do several mechanics work in parallel?" | yes, three
::

Then say what you leave out: "No screens, no database, no booking of appointments. Is that fine?" Write four or five lines on the board. They protect you later.

## Step 2: Name
Go through the story and collect the things. Ask three questions about each: *Has it data? Does it do something? Does it have a life of its own?*

::tree What we found
workshop
  things with a life
    repair order
  fixed lists
    job
    status
  only a name or a text
    customer
    bike
  rules that may change
    price rule
::

This step has a lesson of its own: [Finding the classes](identifying-entities.html).

## Step 3: Draw
Start with the **one** class in the middle of the story. Here it is the order. Then add what it needs. Do not start with "User".

::uml First version: the heart
RepairOrder:hl@0,0 | - id: int | - customer: String | - jobs: List | - status: Status | + start() | + finish() | + handOver()
enum Job@1.7,0 | TYRE | BRAKES | CHAIN | + minutes: int | + parts: int
enum Status@1.7,1 | WAITING | IN_REPAIR | READY | PICKED_UP
RepairOrder --> 1..* Job
RepairOrder --> 1 Status
::

If there is a status, draw the states now. It takes one minute and prevents most mistakes.

::state The life of an order
s:start@0,0 | WAITING@1,0 | IN_REPAIR:hl@2.5,0 | READY:ok@4,0 | PICKED_UP@4,1.1
s > WAITING: bring
WAITING > IN_REPAIR: start
IN_REPAIR > READY: finish
READY > PICKED_UP: hand over
::

Then the class that the outside world talks to, and the parts that may change:

::uml Second version: the shop around it
Workshop:hl@0,0.3 | - orders: Map | - waiting: Queue | + bring(...): int | + takeNext() | + finish(id) | + pickUp(id): int
RepairOrder@1.9,0
interface PriceRule:new@1.9,0.8 | + cents(order): int
interface ReadyListener:new@1.9,1.7 | + ready(order)
Normal@3.4,0.5
MemberPrice@3.4,1.1
Workshop *--> 0..* RepairOrder
Workshop --> PriceRule: asks
Workshop --> 0..* ReadyListener: tells
Normal ..|> PriceRule
MemberPrice ..|> PriceRule
::

Explain each line in one sentence: "The shop owns the orders. The price is behind an interface, because you said members pay less."

## Step 4: Write
Write the main story first: bring, take, finish, pick up. No getters, no comments about what you could also do.

```java
import java.util.*;
import java.util.function.Consumer;

enum Job {
    TYRE(20, 1500), BRAKES(15, 800), CHAIN(25, 2200);
    final int minutes, parts;                             // parts in cents
    Job(int minutes, int parts) { this.minutes = minutes; this.parts = parts; }
}
enum Status { WAITING, IN_REPAIR, READY, PICKED_UP }

class RepairOrder {
    final int id;
    final String customer;
    final List<Job> jobs;
    private Status status = Status.WAITING;

    RepairOrder(int id, String customer, List<Job> jobs) {
        this.id = id; this.customer = customer; this.jobs = List.copyOf(jobs);
    }
    void start() { move(Status.WAITING, Status.IN_REPAIR); }
    void finish() { move(Status.IN_REPAIR, Status.READY); }
    void handOver() { move(Status.READY, Status.PICKED_UP); }

    private void move(Status from, Status to) {           // one place for all steps
        if (status != from)
            throw new IllegalStateException("order " + id + " is " + status);
        status = to;
    }
}
```
```python
from collections import deque
from collections.abc import Callable
from enum import Enum, auto
from threading import Lock

class Job(Enum):
    TYRE = (20, 1500)  # minutes, parts in cents
    BRAKES = (15, 800)
    CHAIN = (25, 2200)

    def __init__(self, minutes: int, parts: int) -> None:
        self.minutes = minutes
        self.parts = parts

class Status(Enum):
    WAITING = auto()
    IN_REPAIR = auto()
    READY = auto()
    PICKED_UP = auto()

class RepairOrder:
    def __init__(self, order_id: int, customer: str, jobs: list[Job]) -> None:
        self.id = order_id
        self.customer = customer
        self.jobs = tuple(jobs)
        self._status = Status.WAITING

    def start(self) -> None:
        self._move(Status.WAITING, Status.IN_REPAIR)
    def finish(self) -> None:
        self._move(Status.IN_REPAIR, Status.READY)
    def hand_over(self) -> None:
        self._move(Status.READY, Status.PICKED_UP)

    def _move(self, old: Status, new: Status) -> None:  # one place for all steps
        if self._status is not old:
            raise RuntimeError(f"order {self.id} is {self._status.name}")
        self._status = new
```

```java
interface PriceRule { int cents(RepairOrder o); }

class Workshop {
    private final Map<Integer, RepairOrder> orders = new HashMap<>();
    private final Deque<RepairOrder> waiting = new ArrayDeque<>();
    private final PriceRule price;
    private final Consumer<RepairOrder> onReady;

    Workshop(PriceRule price, Consumer<RepairOrder> onReady) {
        this.price = price; this.onReady = onReady;
    }
    synchronized int bring(String customer, Job... jobs) {
        RepairOrder o = new RepairOrder(orders.size() + 1, customer, List.of(jobs));
        orders.put(o.id, o);
        waiting.add(o);
        return o.id;
    }
    synchronized Optional<RepairOrder> takeNext() {
        RepairOrder o = waiting.poll();
        if (o != null) o.start();
        return Optional.ofNullable(o);
    }
    void finish(int id) {
        RepairOrder o;
        synchronized (this) { o = find(id); o.finish(); }
        onReady.accept(o);                              // outside the lock: sending is slow
    }
    synchronized int pickUp(int id) {
        find(id).handOver();
        return price.cents(find(id));
    }
    private RepairOrder find(int id) {
        RepairOrder o = orders.get(id);
        if (o == null) throw new NoSuchElementException("no order " + id);
        return o;
    }
}

PriceRule normal = o -> o.jobs.stream().mapToInt(j -> j.minutes * 60 + j.parts).sum();
Set<String> members = Set.of("Ben");
PriceRule withMembers = o -> {
    int percent = members.contains(o.customer) ? 90 : 100;
    return normal.cents(o) * percent / 100;
};

Workshop shop = new Workshop(withMembers, o -> System.out.println("SMS to " + o.customer));
int a = shop.bring("Anna", Job.TYRE, Job.BRAKES), b = shop.bring("Ben", Job.CHAIN);
shop.takeNext();
try { shop.pickUp(a); }
catch (IllegalStateException e) { System.out.println("no: " + e.getMessage()); }
shop.finish(a);
System.out.println("Anna pays " + shop.pickUp(a));
shop.takeNext();
shop.finish(b);
System.out.println("Ben pays " + shop.pickUp(b));
```
```python
PriceRule = Callable[[RepairOrder], int]

class Workshop:
    def __init__(self, price: PriceRule, on_ready: Callable[[RepairOrder], None]) -> None:
        self._orders: dict[int, RepairOrder] = {}
        self._waiting: deque[RepairOrder] = deque()
        self._price = price
        self._on_ready = on_ready
        self._lock = Lock()

    def bring(self, customer: str, *jobs: Job) -> int:
        with self._lock:
            o = RepairOrder(len(self._orders) + 1, customer, list(jobs))
            self._orders[o.id] = o
            self._waiting.append(o)
            return o.id

    def take_next(self) -> RepairOrder | None:
        with self._lock:
            if not self._waiting:
                return None
            o = self._waiting.popleft()
            o.start()
            return o

    def finish(self, order_id: int) -> None:
        with self._lock:
            o = self._orders[order_id]
            o.finish()
        self._on_ready(o)  # outside the lock: sending is slow

    def pick_up(self, order_id: int) -> int:
        with self._lock:
            self._orders[order_id].hand_over()
            return self._price(self._orders[order_id])

def normal(o: RepairOrder) -> int:
    return sum(j.minutes * 60 + j.parts for j in o.jobs)

def with_members(o: RepairOrder) -> int:
    return normal(o) * (90 if o.customer in {"Ben"} else 100) // 100

shop = Workshop(with_members, lambda o: print(f"SMS to {o.customer}"))
a, b = shop.bring("Anna", Job.TYRE, Job.BRAKES), shop.bring("Ben", Job.CHAIN)
shop.take_next()
try:
    shop.pick_up(a)
except RuntimeError as e:
    print(f"no: {e}")
shop.finish(a)
print(f"Anna pays {shop.pick_up(a)}")
shop.take_next()
shop.finish(b)
print(f"Ben pays {shop.pick_up(b)}")
```
```text
no: order 1 is IN_REPAIR
SMS to Anna
Anna pays 4400
SMS to Ben
Ben pays 3330
```

Finish with a walk through your own code: "Anna brings a bike ...". Point to each method with your finger. Interviewers follow a story more easily than a list of classes.

## Step 5: Change
Now come the "what if" questions. A good design answers most of them with **one new class**.

::stack Where do the new wishes land?
cols: wish | what changes | what stays
{good} Student price | one new price rule | workshop, order
{good} Mail as well as SMS | one new listener | workshop, order
{good} New repair "lights" | one line in the list of jobs | everything else
{tcp} Urgent bikes first | the queue is sorted | order, prices
{warm} Three mechanics at once | the lock is already there: `takeNext` looks and takes in one step | the rest
::

## The six families
Most questions belong to one of six families. In each family the middle of the design looks similar. Recognise the family, and you have half of the answer.

::stack Which family is it?
cols: family | what is in the middle | often used
{hot} Book something limited: [parking lot](design-parking-lot.html), [cinema](design-movie-booking.html), [car rental](design-car-rental.html) | the thing, the booking, and a check "is it free?" | lock, price rule
{hot} Machines with phases: [vending machine](design-vending-machine.html), [ATM](design-atm.html), [elevator](design-elevator.html) | states | [state](state.html)
{tcp} Games: [tic tac toe](design-tic-tac-toe.html), [chess](design-chess.html) | board, players, whose turn | rules as classes
{tcp} People and content: [social network](design-social-network.html), [chat](design-chat.html) | users, posts, lists | [observer](observer.html)
{good} Money and orders: [shared bills](design-splitwise.html), [auction](design-auction.html) | an order with a status, exact sums | strategy, state
{good} Tools for programs: [cache](design-lru-cache.html), [logger](design-logger.html), [rate limiter](design-rate-limiter.html) | one clever data structure | lock, strategy
::

The bicycle shop is a mixture: an order with a status, and something limited (the time of the mechanics).

## If you are stuck
- *No idea how to start?* Tell the main story aloud and write each step as a method name.
- *Too many classes?* Remove all that have only a name and no behaviour.
- *A long silence?* Say what you are thinking: "I am not sure whether the price belongs to the order or to the shop. The rules may change, so I take it out."

> tip: Print this on your mind|**Ask, Name, Draw, Write, Change.** Before each new step say the word: "Good, now I name the classes." The interviewer sees that you have a plan.

## The official words
| They say | It means |
| **Requirements gathering** | The first step: asking what the program must do |
| **Core entity** | The thing in the middle of the story, here the repair order |
| **Extensibility** | How easily a new wish fits in |
| **Concurrency** | Several people or threads act at the same time |
| **Trade-off** | What you win and what you pay with a decision |
| **Edge case** | A rare case that must work too, such as "pick up before it is ready" |

!! Five steps for every question: ask, name, draw, write, change.
!! Start with the class in the middle of the story, not with the user.
!! Put what may change behind an interface, and draw the states if there is a status.

?? What are the five steps?
Ask, name, draw, write, change.
?? Which question should never be forgotten in step 1?
How many people or threads act at the same time. The answer decides about locks.
?? With which class do you start drawing?
With the one in the middle of the main story, for example the order or the booking.
?? How do you know that your design is good?
A new wish needs one new class or one new line, and the main classes stay as they are.
?? Name three of the six families of questions.
For example: book something limited, machines with phases, games, people and content, money and orders, tools for programs.

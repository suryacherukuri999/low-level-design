title: Design a restaurant
sum: From the empty table to the paid bill. Each dish walks through its own states, and the bill is a list of small rules.
words: restaurant management system table order dish kitchen chef waiter bill tax service charge decorator state observer facade reservation low level design
code: resto resto resto
---
Guests sit down, a waiter writes the order, cooks prepare the dishes, the waiter brings them, and at the end there is a bill. Many things happen at once here. So the question is really: **which object remembers what**, so that nothing is cooked twice, forgotten, or paid too early?

> ex: The slips above the stove|In the kitchen paper slips hang on a rail. One slip per table, one line per dish. The cook does not strike out the whole slip but **one line**: the soup is out, the pasta still cooks. And if table 2 wants a salad later, somebody writes one more line on the same slip.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} Who gives out the tables? | "Hosts at the door, the smallest table that fits." | one method `seat(people)`
{hot} May guests order more later? | "Of course." | the order stays open
{hot} Are all dishes ready together? | "No, each one for itself." | the **dish line** has a state, not the order
{tcp} Who hears that a dish is ready? | "The waiter of this table." | a call back to the waiter
{hot} What is on the bill? | "Dishes, service, tax, sometimes a voucher. It changes." | a list of rules
{warm} Reservations, stock, staff plans? | "Later." | leave out
::

## Name
::cells The slip of table 2 at 19:30
row dish: soup, pasta, salad
row state: SERVED:ok, COOKING:hot, ORDERED:new
note: One order, three states. "The order is COOKING" would be wrong for two of three lines.
::

So we have a `Dish` (the entry in the menu: name and price), an `Item` (one line on the slip: this dish, for this table, now COOKING) and an `Order` (the slip). Dish and item differ like title and copy in the [library](design-library.html).

Do you need a class `Table` with FREE and TAKEN? Not yet. A table is taken **exactly when it has an open order**. If you store this fact a second time, the two can disagree one day. Ask the map of open orders instead.

## Draw
::state The life of one line
s:start@0,0 | ORDERED:new@0.8,0 | COOKING:hl@1.9,0 | READY@3,0 | SERVED:ok@4.1,0
s > ORDERED
ORDERED > COOKING: cook
COOKING > READY: done
READY > SERVED: waiter
::

::uml Step 1: the slip
Order:hl@0,0 | + table: int | + waiter: String | - items: List | + allServed(): boolean
Item:new@1.6,0 | + dish: Dish | + order: Order | - state: State | + to(next)
record Dish@3,0 | + name: String | + cents: int
Order *--> 1..* Item: lines
Item --> 1 Dish
::

::uml Step 2: the restaurant connects door, kitchen and till
Restaurant:hl@0,0.6 | - open: Map of table to Order | - kitchen: Queue of Item | - charges: List | + seat(people, waiter): int | + order(table, dishes) | + startCooking(): Item | + ready(item) | + serve(item) | + bill(table): List | + paid(table)
Order:dim@2,0
interface WaiterCall:new@2,0.9 | + pickUp(waiter, item)
interface Charge:new@2,2 | + on(soFar): BillLine
record Percent@1.4,3.3 | + text, percent
record Voucher@2.6,3.3 | + cents
Restaurant *--> 0..* Order
Restaurant --> 1 WaiterCall: tells
Restaurant --> 0..* Charge: in this order
Percent ..|> Charge
Voucher ..|> Charge
::

`Restaurant` is a [Facade](facade.html): host, waiter, cook and till talk to one object and do not know each other.

::useq A soup for table 2
Ben (waiter):actor | r: Restaurant | Eve (cook):actor
0>1: order(2, soup)
1-->0: written, in the queue
2>1: startCooking()
1-->2: soup for table 2
2: ten minutes
2>1: ready(soup)
1>>0: pickUp(soup, table 2)
1-->2: ok
0>1: serve(soup)
1-->0: SERVED
::

## Write: slip and bill rules
```java
import java.util.*;
import java.util.function.BiConsumer;

record Dish(String name, int cents) { }

class Order {
    final int table;
    final String waiter;
    final List<Item> items = new ArrayList<>();
    Order(int table, String waiter) { this.table = table; this.waiter = waiter; }

    boolean allServed() {
        return items.stream().allMatch(i -> i.state() == Item.State.SERVED);
    }
}
class Item {
    enum State { ORDERED, COOKING, READY, SERVED }
    final Dish dish;
    final Order order;
    private State state = State.ORDERED;
    Item(Dish dish, Order order) { this.dish = dish; this.order = order; }

    State state() { return state; }
    void to(State next) {
        if (next.ordinal() != state.ordinal() + 1)
            throw new IllegalStateException(dish.name() + " is " + state);
        state = next;
    }
}

record BillLine(String text, int cents) { }
interface Charge { BillLine on(int soFar); }

record Percent(String text, int percent) implements Charge {
    public BillLine on(int soFar) {
        return new BillLine(text, (soFar * percent + 50) / 100);    // rounded
    }
}
record Voucher(int cents) implements Charge {
    public BillLine on(int soFar) {
        return new BillLine("voucher", -Math.min(cents, soFar));
    }
}
```
```python
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass, field
from enum import IntEnum
from threading import RLock
from typing import Protocol

@dataclass(frozen=True)
class Dish:
    name: str
    cents: int

class State(IntEnum):
    ORDERED = 0
    COOKING = 1
    READY = 2
    SERVED = 3

@dataclass
class Order:
    table: int
    waiter: str
    items: list["Item"] = field(default_factory=list)

    def all_served(self) -> bool:
        return all(i.state is State.SERVED for i in self.items)

class Item:
    def __init__(self, dish: Dish, order: Order) -> None:
        self.dish = dish
        self.order = order
        self.state = State.ORDERED

    def to(self, next_state: State) -> None:
        if next_state != self.state + 1:
            raise ValueError(f"{self.dish.name} is {self.state.name}")
        self.state = next_state

@dataclass(frozen=True)
class BillLine:
    text: str
    cents: int

class Charge(Protocol):
    def on(self, so_far: int) -> BillLine: ...

@dataclass(frozen=True)
class Percent:
    text: str
    percent: int

    def on(self, so_far: int) -> BillLine:
        return BillLine(self.text, (so_far * self.percent + 50) // 100)   # rounded

@dataclass(frozen=True)
class Voucher:
    cents: int

    def on(self, so_far: int) -> BillLine:
        return BillLine("voucher", -min(self.cents, so_far))
```

Every rule sees the **sum so far** and answers with one line. So the order of the list matters, and it is visible in one place:

::stack The same dinner, 27.00 for the dishes
cols: rule | voucher last | voucher first
{plain} dishes | 2,700 | 2,700
{warm} voucher 500 | | -500, makes 2,200
{tcp} service 10 % | +270, makes 2,970 | +220, makes 2,420
{tcp} tax 7 % | +208, makes 3,178 | +169, makes 2,589
{warm} voucher 500 | -500 |
{good} to pay | 2,678 | 2,589
::

> tip: Many books wrap the bill in objects here, `Tax(Service(Bill))`, the [Decorator](decorator.html). A list of rules does the same, is easier to read, and can print each line. Say that you know both and why you take the list.

## Write: the restaurant
```java
class Restaurant {
    private final Map<Integer, Integer> seats;              // table number, seats
    private final Map<Integer, Order> open = new HashMap<>();
    private final Queue<Item> kitchen = new ArrayDeque<>();
    private final List<Charge> charges;
    private final BiConsumer<String, Item> pickUp;

    Restaurant(Map<Integer, Integer> seats, List<Charge> charges,
               BiConsumer<String, Item> pickUp) {
        this.seats = new TreeMap<>(seats);
        this.charges = charges;
        this.pickUp = pickUp;
    }
    synchronized int seat(int people, String waiter) {
        int table = seats.keySet().stream()
            .filter(t -> !open.containsKey(t) && seats.get(t) >= people)
            .min(Comparator.comparing(seats::get))
            .orElseThrow(() -> new IllegalStateException("no table for " + people));
        open.put(table, new Order(table, waiter));
        return table;
    }
    synchronized void order(int table, Dish... dishes) {
        Order order = get(table);
        for (Dish d : dishes) {
            Item item = new Item(d, order);
            order.items.add(item);
            kitchen.add(item);
        }
    }
    synchronized Item startCooking() {          // null: nothing to do
        Item item = kitchen.poll();
        if (item != null) item.to(Item.State.COOKING);
        return item;
    }
    void ready(Item item) {
        synchronized (this) { item.to(Item.State.READY); }
        pickUp.accept(item.order.waiter, item);
    }
    synchronized void serve(Item item) { item.to(Item.State.SERVED); }

    synchronized List<BillLine> bill(int table) {
        Order order = get(table);
        if (!order.allServed()) throw new IllegalStateException("not everything is served");
        List<BillLine> lines = new ArrayList<>();
        for (Item i : order.items) lines.add(new BillLine(i.dish.name(), i.dish.cents()));
        int sum = lines.stream().mapToInt(BillLine::cents).sum();
        for (Charge c : charges) {
            BillLine line = c.on(sum);
            lines.add(line);
            sum += line.cents();
        }
        lines.add(new BillLine("to pay", sum));
        return lines;
    }
    synchronized void paid(int table) { bill(table); open.remove(table); }

    private Order get(int table) {
        Order order = open.get(table);
        if (order == null) throw new IllegalStateException("table " + table + " is free");
        return order;
    }
}
```
```python
class Restaurant:
    def __init__(self, seats: dict[int, int], charges: list[Charge],
                 pick_up: Callable[[str, Item], None]) -> None:
        self._seats = seats                 # table number: seats
        self._charges = charges
        self._pick_up = pick_up
        self._open: dict[int, Order] = {}
        self._kitchen: deque[Item] = deque()
        self._lock = RLock()

    def seat(self, people: int, waiter: str) -> int:
        with self._lock:
            fit = [t for t, n in self._seats.items() if t not in self._open and n >= people]
            if not fit:
                raise ValueError(f"no table for {people}")
            table = min(fit, key=lambda t: self._seats[t])
            self._open[table] = Order(table, waiter)
            return table

    def order(self, table: int, *dishes: Dish) -> None:
        with self._lock:
            order = self._get(table)
            for d in dishes:
                item = Item(d, order)
                order.items.append(item)
                self._kitchen.append(item)

    def start_cooking(self) -> Item | None:     # None: nothing to do
        with self._lock:
            if not self._kitchen:
                return None
            item = self._kitchen.popleft()
            item.to(State.COOKING)
            return item

    def ready(self, item: Item) -> None:
        with self._lock:
            item.to(State.READY)
        self._pick_up(item.order.waiter, item)

    def serve(self, item: Item) -> None:
        with self._lock:
            item.to(State.SERVED)

    def bill(self, table: int) -> list[BillLine]:
        with self._lock:
            order = self._get(table)
            if not order.all_served():
                raise ValueError("not everything is served")
            lines = [BillLine(i.dish.name, i.dish.cents) for i in order.items]
            total = sum(line.cents for line in lines)
            for c in self._charges:
                line = c.on(total)
                lines.append(line)
                total += line.cents
            return lines + [BillLine("to pay", total)]

    def paid(self, table: int) -> None:
        with self._lock:
            self.bill(table)        # fails if something is missing
            del self._open[table]

    def _get(self, table: int) -> Order:
        if table not in self._open:
            raise ValueError(f"table {table} is free")
        return self._open[table]
```

An evening for three guests:

```java
Dish soup = new Dish("soup", 650), pasta = new Dish("pasta", 1250);
Dish salad = new Dish("salad", 800);
Restaurant r = new Restaurant(Map.of(1, 2, 2, 4, 3, 8),
    List.of(new Percent("service", 10), new Percent("tax", 7), new Voucher(500)),
    (waiter, i) -> System.out.println(
        "  " + waiter + ": " + i.dish.name() + " for table " + i.order.table));
int table = r.seat(3, "Ben");
r.order(table, soup, pasta);
Item first = r.startCooking();
r.ready(first);
r.serve(first);
r.order(table, salad);
try { r.bill(table); }
catch (IllegalStateException e) { System.out.println("no bill: " + e.getMessage()); }
for (Item i = r.startCooking(); i != null; i = r.startCooking()) {
    r.ready(i);
    r.serve(i);
}
for (BillLine l : r.bill(table)) System.out.println(l.text() + " " + l.cents());
System.out.println("8 people get table " + r.seat(8, "Cara"));
r.paid(table);
System.out.println("4 people get table " + r.seat(4, "Cara"));
```
```python
soup, pasta, salad = Dish("soup", 650), Dish("pasta", 1250), Dish("salad", 800)
r = Restaurant({1: 2, 2: 4, 3: 8},
               [Percent("service", 10), Percent("tax", 7), Voucher(500)],
               lambda who, i: print(f"  {who}: {i.dish.name} for table {i.order.table}"))
table = r.seat(3, "Ben")
r.order(table, soup, pasta)
first = r.start_cooking()
assert first is not None
r.ready(first)
r.serve(first)
r.order(table, salad)
try:
    r.bill(table)
except ValueError as error:
    print("no bill:", error)
while item := r.start_cooking():
    r.ready(item)
    r.serve(item)
for line in r.bill(table):
    print(line.text, line.cents)
print("8 people get table", r.seat(8, "Cara"))
r.paid(table)
print("4 people get table", r.seat(4, "Cara"))
```
```text
  Ben: soup for table 2
no bill: not everything is served
  Ben: pasta for table 2
  Ben: salad for table 2
soup 650
pasta 1250
salad 800
service 270
tax 208
voucher -500
to pay 2678
8 people get table 3
4 people get table 2
```

## Change: two hosts, three cooks
::lanes Two hosts, one free table
x: 0, 1, 2, 3, 4
lane Host 1 :: 0-1 find table 2:ok; 1-2 open it:ok
lane Host 2 :: 0-2 waits; 2-4 looks again, takes 3:ok
mark 2: "find" and "take" are one step
::

`seat` finds **and** takes the table under one lock. `startCooking` takes the line out of the queue **and** sets it to COOKING, so two cooks never get the same soup. The waiter is called outside the lock: a slow bell must not stop the kitchen.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Cooks wait for work | a blocking queue instead of "nothing to do", see [Producer and consumer](producer-consumer.html)
{good} Drinks go to the bar | one queue per station, `Dish` knows its station
{tcp} Cancel a dish | allowed only while it is ORDERED: one more state, one more arrow
{tcp} Split the bill | `bill` gets a list of items instead of the whole order
{warm} Reservations | now a class `Table` is worth it, with a calendar, see [Meeting rooms](design-meeting-rooms.html)
::

## How to say it
> "An order is the slip of one table, and each line on it is an item with its own state: ordered, cooking, ready, served. The restaurant is a facade for host, waiter, cook and till. New items go into the kitchen queue, and when one is ready, the waiter of that table is called. The bill is a list of rules, each sees the sum so far and adds one line, so new charges need no change in the old code."

## The official words
| They say | It means |
| **Line item** | One line on the slip, with its own state |
| **Callback** | The kitchen calls the waiter when a dish is ready |
| **Single source of truth** | Each fact stands in one place only |
| **Derived state** | A fact that follows from others, such as "the table is taken" |

!! The state belongs to the single dish line, not to the whole order.
!! Do not store "taken" twice: a table is taken when it has an open order.
!! Bill rules are a list, and each one sees the sum so far.

?? Why does the order have no state COOKING?
Its lines are in different states at the same time. The state of the order can be worked out: it is finished when all lines are served.
?? What is the difference between Dish and Item?
The dish is the entry in the menu and exists once. The item is this dish on one slip, with a table and a state of its own.
?? Why is it dangerous to store both "table 2 is taken" and the open order of table 2?
The same fact stands in two places. If one of them is forgotten after paying, a free table looks taken for ever.
?? A voucher and a service charge: why does the order matter?
Service is a percentage of the sum so far. With the voucher first the sum is smaller, so the service is smaller too: 25.89 instead of 26.78 in the example.
?? How do you make sure that two cooks never cook the same soup?
Taking it out of the queue and setting it to COOKING is one step under a lock.

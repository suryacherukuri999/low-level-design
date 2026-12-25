title: Design the stock of a shop
sum: Goods in several warehouses, a book with every change, a warning when something runs low, and moving goods without losing any.
words: inventory management system stock warehouse product transfer movement ledger audit low stock restock reorder strategy observer deadlock lock order low level design
code: stock stock stock
---
A shop has goods in two warehouses. Trucks bring new goods, customers buy, and sometimes a box is moved from one warehouse to the other. The computer must always know: **how many** pieces lie **where**. That is only a number per product and place. The interesting part is to keep this number right when many people change it at once.

> ex: Two shelves in a shared flat|Food stands in the kitchen and in the cellar. On the door hangs a paper: "took 2 tins, Cara", "carried 6 tins up from the cellar, Dev". When a tin is missing, you read the paper. Without the paper you only know that something is wrong, but never why.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} One warehouse? | "Several, each with its own stock." | the number belongs to product **and** place
{hot} Which changes are there? | "In, out, and from one place to another." | moving touches two places at once
{hot} Must we see why a number is wrong? | "Yes, every change with a reason." | a book of all changes
{tcp} Who wants to know if stock is low? | "The buyers. Later also an app." | listeners
{tcp} How much do we order then? | "That rule changes often." | a rule as an object
{hot} Can the stock go below zero? | "Never." | check and change in one step
{warm} Prices, suppliers, sites? | "Not now." | leave out
::

## Name: the number and the book
Most people write one map: product to number. It works, but after a year nobody can explain why it says 5 and the shelf holds 3. So write a **line for every change**, like a bank does. The number is then only the sum of all lines.

::cells The book of warehouse North for clay pots
row change: +50:ok, -42:hot, -3:hot, -2:warm
row why: delivery 7, order 1001, order 1002, to South
row count: 50, 8:new, 5:new, 3:new
note: 50 - 42 - 3 - 2 = 3. If the shelf holds 2, you know that one line is missing.
::

> note: You still keep the count, because adding up a million lines for each question would be slow. But count and line are always written together.

## Draw
::uml Step 1: a warehouse and its book
Warehouse:hl@0,0 | - id, name | - counts: Map | - book: List | + count(product): int | + change(product, n, why): int
record Line:new@1.5,0 | + product: Product | + change: int | + why: String
record Product@3,0 | + code, name | + cents: int | + lowAt: int
Warehouse *--> 0..* Line: writes
Line --> 1 Product
::

`change` is the only method that touches the number. It checks "not below zero", sets the new count and writes the line. The number `lowAt` means: from this amount on, please order.

::uml Step 2: warnings and rules around it
Inventory:hl@0,0.5 | + receive(place, product, n, why) | + take(place, product, n, why) | + transfer(from, to, product, n)
Warehouse:dim@2,0
interface LowStock:new@2,1.2 | + low(place, product, left)
AutoOrder@2,2.8 | - rule: Refill
interface Refill:new@0,2.8 | + amount(product, left): int
Inventory ..> Warehouse: changes
Inventory --> 0..* LowStock: tells
AutoOrder ..|> LowStock
AutoOrder --> 1 Refill: asks
::

Two known patterns do the work: [Observer](observer.html) for "tell whoever wants to know", and [Strategy](strategy.html) for "how much do we order". `AutoOrder` is one of the listeners. A line on a screen would be another one.

When exactly do you warn? If you warn at every sale below 10, the buyers get 8 mails for the last 8 pots. Warn only when the count **crosses the line**: before it was above, now it is not.

::plot One warning, not many
x: hours 0 to 6
y: 0 to 50 pots
xt: 0, 1, 2, 3, 4, 5, 6
yt: 0, 10, 30, 50
line clay pots [hot]: 0 50, 1 50, 1 8, 2 8, 2 5, 4 5, 4 27, 6 27
line order from 10 on [dim]: 0 10, 6 10
mark 1 8 l: warning
mark 4 27 a: 22 new pots
::

## Write: the warehouse
```java
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;

record Product(String code, String name, int cents, int lowAt) { }
record Line(Product product, int change, String why) { }

class Warehouse {
    final int id;
    final String name;
    private final Map<Product, Integer> counts = new HashMap<>();
    private final List<Line> book = new ArrayList<>();

    Warehouse(int id, String name) { this.id = id; this.name = name; }

    synchronized int count(Product p) { return counts.getOrDefault(p, 0); }

    synchronized int change(Product p, int n, String why) {
        int now = count(p);
        if (now + n < 0)
            throw new IllegalStateException(name + " has only " + now + " x " + p.name());
        counts.put(p, now + n);
        book.add(new Line(p, n, why));
        return now + n;
    }
    synchronized boolean bookIsRight(Product p) {
        int sum = 0;
        for (Line l : book) if (l.product().equals(p)) sum += l.change();
        return sum == count(p);
    }
}
```
```python
from collections.abc import Callable
from dataclasses import dataclass
from threading import RLock, Thread
from typing import Protocol

@dataclass(frozen=True)
class Product:
    code: str
    name: str
    cents: int
    low_at: int

@dataclass(frozen=True)
class Line:
    product: Product
    change: int
    why: str

class Warehouse:
    def __init__(self, id: int, name: str) -> None:
        self.id = id
        self.name = name
        self.lock = RLock()     # the same thread may take it twice
        self._counts: dict[Product, int] = {}
        self._book: list[Line] = []

    def count(self, p: Product) -> int:
        with self.lock:
            return self._counts.get(p, 0)

    def change(self, p: Product, n: int, why: str) -> int:
        with self.lock:
            now = self.count(p)
            if now + n < 0:
                raise ValueError(f"{self.name} has only {now} x {p.name}")
            self._counts[p] = now + n
            self._book.append(Line(p, n, why))
            return now + n

    def book_is_right(self, p: Product) -> bool:
        with self.lock:
            return sum(l.change for l in self._book if l.product == p) == self.count(p)
```

Each warehouse has **its own lock**. So a sale in North does not wait for a delivery in South.

## Write: moving goods
Moving is two changes, "minus here" and "plus there". They must happen **together**: nobody may look in between and see too few pots. So you need both locks. And here lies the trap of this question.

::lanes Two trucks, each waits for the other
x: 0, 1, 2, 3, 4
lane North to South :: 0-1 locks North:ok; 1-4 waits for South:hot
lane South to North :: 0-1 locks South:ok; 1-4 waits for North:hot
mark 1: nobody can go on
::

This is a **deadlock**: both hold one lock and wait for the other, for ever. The cure is a fixed order: everybody takes the lock of the warehouse with the **smaller id** first.

::lanes Both take North first
x: 0, 1, 2, 3, 4
lane North to South :: 0-1 North:ok; 1-2 South:ok
lane South to North :: 0-2 waits for North; 2-3 North:ok; 3-4 South:ok
mark 2: both locks are free again
::

```java
interface LowStock { void low(Warehouse w, Product p, int left); }
interface Refill { int amount(Product p, int left); }

class AutoOrder implements LowStock {
    private final Refill rule;
    AutoOrder(Refill rule) { this.rule = rule; }

    public void low(Warehouse w, Product p, int left) {
        System.out.println("  " + w.name + ": " + left + " x " + p.name()
            + " left, please order " + rule.amount(p, left));
    }
}

class Inventory {
    private final List<LowStock> listeners = new CopyOnWriteArrayList<>();

    void listen(LowStock l) { listeners.add(l); }

    void receive(Warehouse w, Product p, int n, String why) {
        w.change(p, positive(n), why);
    }
    void take(Warehouse w, Product p, int n, String why) {
        int left = w.change(p, -positive(n), why);
        warn(w, p, left + n, left);
    }
    void transfer(Warehouse from, Warehouse to, Product p, int n) {
        Warehouse first = from.id < to.id ? from : to;
        Warehouse second = first == from ? to : from;
        int left;
        synchronized (first) {
            synchronized (second) {
                left = from.change(p, -positive(n), "to " + to.name);
                to.change(p, n, "from " + from.name);
            }
        }
        warn(from, p, left + n, left);
    }
    private void warn(Warehouse w, Product p, int before, int left) {
        if (before > p.lowAt() && left <= p.lowAt())
            for (LowStock l : listeners) l.low(w, p, left);
    }
    private static int positive(int n) {
        if (n <= 0) throw new IllegalArgumentException("amount must be above 0");
        return n;
    }
}
```
```python
class LowStock(Protocol):
    def low(self, w: Warehouse, p: Product, left: int) -> None: ...

Refill = Callable[[Product, int], int]

class AutoOrder:
    def __init__(self, rule: Refill) -> None:
        self._rule = rule

    def low(self, w: Warehouse, p: Product, left: int) -> None:
        print(f"  {w.name}: {left} x {p.name} left, please order {self._rule(p, left)}")

class Inventory:
    def __init__(self) -> None:
        self._listeners: list[LowStock] = []

    def listen(self, listener: LowStock) -> None:
        self._listeners.append(listener)

    def receive(self, w: Warehouse, p: Product, n: int, why: str) -> None:
        w.change(p, positive(n), why)

    def take(self, w: Warehouse, p: Product, n: int, why: str) -> None:
        left = w.change(p, -positive(n), why)
        self._warn(w, p, left + n, left)

    def transfer(self, source: Warehouse, to: Warehouse, p: Product, n: int) -> None:
        first, second = sorted((source, to), key=lambda w: w.id)
        with first.lock, second.lock:
            left = source.change(p, -positive(n), f"to {to.name}")
            to.change(p, n, f"from {source.name}")
        self._warn(source, p, left + n, left)

    def _warn(self, w: Warehouse, p: Product, before: int, left: int) -> None:
        if before > p.low_at >= left:
            for listener in self._listeners:
                listener.low(w, p, left)

def positive(n: int) -> int:
    if n <= 0:
        raise ValueError("amount must be above 0")
    return n
```

If `from` has too few pots, the first `change` fails and nothing is written. If it works, the second one cannot fail, because adding is always allowed. That is why "minus" comes first. The listeners are called **after** the locks are given back.

A normal day, and then two trucks that drive 2,000 times in opposite directions at the same time:

```java
Product pot = new Product("P-1", "clay pot", 350, 10);
Warehouse north = new Warehouse(1, "North"), south = new Warehouse(2, "South");
Inventory shop = new Inventory();
shop.listen(new AutoOrder((p, left) -> 3 * p.lowAt() - left));
shop.receive(north, pot, 50, "delivery 7");
shop.receive(south, pot, 5, "delivery 8");
shop.take(north, pot, 42, "order 1001");
shop.take(north, pot, 3, "order 1002");
try { shop.take(north, pot, 9, "order 1003"); }
catch (IllegalStateException e) { System.out.println("no: " + e.getMessage()); }
shop.transfer(north, south, pot, 2);
System.out.println("North " + north.count(pot) + ", South " + south.count(pot));

shop.receive(north, pot, 4997, "delivery 9");
shop.receive(south, pot, 4993, "delivery 10");
Thread a = new Thread(() -> {
    for (int i = 0; i < 2000; i++) shop.transfer(north, south, pot, 1);
});
Thread b = new Thread(() -> {
    for (int i = 0; i < 2000; i++) shop.transfer(south, north, pot, 1);
});
a.start(); b.start();
a.join(); b.join();
System.out.println("North " + north.count(pot) + ", South " + south.count(pot));
if (north.bookIsRight(pot) && south.bookIsRight(pot))
    System.out.println("both books are right");
```
```python
pot = Product("P-1", "clay pot", 350, 10)
north, south = Warehouse(1, "North"), Warehouse(2, "South")
shop = Inventory()
shop.listen(AutoOrder(lambda p, left: 3 * p.low_at - left))
shop.receive(north, pot, 50, "delivery 7")
shop.receive(south, pot, 5, "delivery 8")
shop.take(north, pot, 42, "order 1001")
shop.take(north, pot, 3, "order 1002")
try:
    shop.take(north, pot, 9, "order 1003")
except ValueError as error:
    print("no:", error)
shop.transfer(north, south, pot, 2)
print(f"North {north.count(pot)}, South {south.count(pot)}")

shop.receive(north, pot, 4997, "delivery 9")
shop.receive(south, pot, 4993, "delivery 10")

def drive(source: Warehouse, to: Warehouse) -> None:
    for _ in range(2000):
        shop.transfer(source, to, pot, 1)

trucks = [Thread(target=drive, args=pair) for pair in ((north, south), (south, north))]
for truck in trucks:
    truck.start()
for truck in trucks:
    truck.join()
print(f"North {north.count(pot)}, South {south.count(pot)}")
if north.book_is_right(pot) and south.book_is_right(pot):
    print("both books are right")
```
```text
  North: 8 x clay pot left, please order 22
no: North has only 5 x clay pot
North 3, South 7
North 5000, South 5000
both books are right
```

One warning, although North sold twice below the line. And after 4,000 moves not a single pot is lost.

## Change
::stack What else the interviewer may ask
cols: new wish | what changes
{good} Always order 100 pieces | another `Refill` rule, one line
{good} A mail to the buyers | another `LowStock` listener
{tcp} Pots in the cart of a customer | a second number, `reserved`. Free is count minus reserved
{tcp} Several shops, one database | check and change in one command: `SET n = n - 3 WHERE n >= 3`
{warm} Goods that go bad | stock per delivery with a date, take the oldest first
{hot} The truck is on the road for a day | a third place "on the way": first North to truck, later truck to South
::

The last row is a good one to know: with a place "on the way", the same method `transfer` is used twice and nothing new has to be invented.

## How to say it
> "Each warehouse holds a count per product and a book with every change, and both are written in one method under the lock of that warehouse. Moving goods needs two locks. I always take the one with the smaller id first, so two trucks in opposite directions cannot block each other. When the count crosses the limit, listeners are told, and one of them orders new goods with a rule that can be exchanged."

## The official words
| They say | It means |
| **Ledger, audit trail** | The book with every change and its reason |
| **Stock movement** | One line of the book: in, out or moved |
| **Reorder point** | The amount from which on you order again, here `lowAt` |
| **SKU (stock keeping unit)** | The code of one kind of product |
| **Lock ordering** | Everybody takes the locks in the same order |
| **Conditional update** | Check and change in one database command |

!! Write a line for every change. The count is the sum of the lines.
!! A move needs both locks, and everybody takes them in the same order.
!! Warn when the limit is crossed, not at every sale below it.

?? Why is the count not enough, why do you need the book?
The count says how many, the book says why. When the shelf and the computer differ, only the lines show what happened.
?? What is a deadlock, and how does the design avoid it?
Two threads hold one lock each and wait for the lock of the other. Here everybody first takes the lock of the warehouse with the smaller id, so they never wait in a circle.
?? Why is "minus" booked before "plus" in a transfer?
Only "minus" can fail, when there are too few pieces. If it fails first, nothing has been changed yet.
?? Why does the check look at the number before and after?
So that there is exactly one warning, at the moment when the count goes over the line. Looking only at the new number would warn at every sale.
?? A customer has 3 pots in the cart but has not paid. What do you store?
A second number, reserved. Others can only buy count minus reserved. If the customer pays, both go down; if not, only reserved goes down again.

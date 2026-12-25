title: Design an online shop
sum: Many parts you already know, joined by one careful method: place the order. Reserve, pay, confirm, and take everything back if one step fails.
words: amazon online shopping ecommerce order checkout reserve payment stock oversell order status state facade saga compensation product catalog search low level design
code: shop shop shop
---
"Design Amazon." Nobody can finish this question, so the first test is: do you cut it down? Catalogue, cart, stock, payment, delivery, reviews: each one could be an interview of its own. The heart is the moment when a cart **becomes an order**, because there three parts must agree.

> ex: Booking a trip by phone|The travel office calls the hotel: "Please keep one room." Then it calls the airline: "One seat, please." The airline says no. A good office now calls the hotel **again** and gives the room back. A bad office forgets it, and the room stays empty for a week.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} What must work today? | "Find a product, order it, pay, see my orders." | sellers, reviews and routes stay out
{hot} Two people want the last piece? | "Only one gets it." | reserve before paying
{hot} What if paying fails? | "Then the piece is free again." | every step needs a way back
{hot} The price changes next week? | "Old orders do not change." | the order copies what it needs
{good} Which states has an order? | "Paid, sent, arrived. Cancel only before it is sent." | a table of moves
{tcp} Who hears about changes? | "The customer, later others too." | listeners
::

The [cart](design-shopping-cart.html), the [stock](design-inventory.html) and the [payment](design-payment-gateway.html) have their own lessons. Here they stay small, and we look at how they work together.

## Draw
::uml The classes
Shop:hl@0.8,0 | + find(filter): List of Product | + ordersOf(customer): List of Order | + order(customer, cart): Order | + send(orderId) | + cancel(orderId)
Stock:new@0,1.6 | - free: Map of code to int | + reserve(lines) | + giveBack(lines)
interface Payment:new@1.05,1.6 | + pay(orderId, cents): boolean | + refund(orderId)
Order:ok@2.2,1.6 | + id, customer | - status: Status | + total(): int | + move(next)
record Line@2.2,2.9 | + code, name | + price, count
Shop --> 1 Stock
Shop --> 1 Payment
Shop *--> 0..* Order
Order *--> 1..* Line
::

`Shop` is a [Facade](facade.html): the web page calls one method, `order`, and does not know about stock and payment. `Payment` is an interface, so a card, a bank or a voucher can stand behind it ([Strategy](strategy.html)).

::cells Why a line copies name and price
row in the shop today: lamp:hot, 55.00:hot
row in Anna's order: lamp:ok, 40.00:ok, 1 piece:ok
note: The shop changed the price. The order still says what Anna paid. Such a copy is a snapshot.
::

## Draw: the heart
::activity Place an order
Reserve all@0,0 | enough?:d@1,0 | Pay@2,0 | paid?:d@3,0 | PAID:ok@4,0
Say no:dim@1,1 | Give back:bad@3,1
Reserve all > enough?
enough? > Pay: [yes]
enough? > Say no: [no]
Pay > paid?
paid? > PAID: [yes]
paid? > Give back: [no]
::

Why reserve first and pay second? Taking money is hard to undo: it needs days to come back. A reserved piece is free again in one line of code. **First the step that is easy to undo, last the step that is hard to undo.**

A chain of steps, each with a way back, is called a **saga**. The step back is called **compensation**. A parcel that left the house has no way back: a return is a new story of its own.

::state The life of an order
s:start@0,0 | NEW@0.8,0 | PAID@1.9,0 | SENT@3,0 | ARRIVED:ok@4.1,0
REFUSED:bad@0.8,1.1 | CANCELLED:bad@1.9,1.1
s > NEW
NEW > PAID: paid
NEW > REFUSED: card says no
PAID > SENT: send
PAID > CANCELLED: cancel
SENT > ARRIVED: arrive
::

## Write: order and stock
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.*;

record Product(String code, String name, int price) { }              // cents
record Line(String code, String name, int price, int count) { }       // a copy

enum Status { NEW, PAID, REFUSED, SENT, ARRIVED, CANCELLED }

class Order {
    private static final Map<Status, Set<Status>> NEXT = Map.of(
        Status.NEW, Set.of(Status.PAID, Status.REFUSED),
        Status.PAID, Set.of(Status.SENT, Status.CANCELLED),
        Status.SENT, Set.of(Status.ARRIVED));
    final int id;
    final String customer;
    final List<Line> lines;
    private Status status = Status.NEW;

    Order(int id, String customer, List<Line> lines) {
        this.id = id; this.customer = customer; this.lines = List.copyOf(lines);
    }
    int total() { return lines.stream().mapToInt(l -> l.price() * l.count()).sum(); }
    synchronized Status status() { return status; }
    synchronized void move(Status next) {               // check and change in one step
        if (!NEXT.getOrDefault(status, Set.of()).contains(next))
            throw new IllegalStateException(id + " is " + status + ", not " + next);
        status = next;
    }
}

class Stock {
    private final Map<String, Integer> free = new HashMap<>();

    synchronized int free(String code) { return free.getOrDefault(code, 0); }
    synchronized void add(String code, int n) { free.put(code, free(code) + n); }

    synchronized void reserve(List<Line> lines) {
        for (Line l : lines)                             // first look at all lines
            if (free(l.code()) < l.count())
                throw new IllegalStateException(
                    "only " + free(l.code()) + " x " + l.name());
        for (Line l : lines) add(l.code(), -l.count());  // then take all
    }
    void giveBack(List<Line> lines) { for (Line l : lines) add(l.code(), l.count()); }
}
```
```python
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from enum import Enum
from itertools import count
from threading import RLock
from typing import Protocol

@dataclass(frozen=True)
class Product:
    code: str
    name: str
    price: int                      # cents

@dataclass(frozen=True)
class Line:                         # a copy
    code: str
    name: str
    price: int
    count: int

class Status(Enum):
    NEW, PAID, REFUSED, SENT, ARRIVED, CANCELLED = range(6)

class Order:
    NEXT = {Status.NEW: {Status.PAID, Status.REFUSED},
            Status.PAID: {Status.SENT, Status.CANCELLED},
            Status.SENT: {Status.ARRIVED}}

    def __init__(self, id: int, customer: str, lines: list[Line]) -> None:
        self.id = id
        self.customer = customer
        self.lines = tuple(lines)
        self.status = Status.NEW
        self._lock = RLock()

    def total(self) -> int:
        return sum(l.price * l.count for l in self.lines)

    def move(self, next: Status) -> None:           # check and change in one step
        with self._lock:
            if next not in self.NEXT.get(self.status, set()):
                raise ValueError(f"{self.id} is {self.status.name}, not {next.name}")
            self.status = next

class Stock:
    def __init__(self) -> None:
        self._free: dict[str, int] = {}
        self._lock = RLock()

    def free(self, code: str) -> int:
        with self._lock:
            return self._free.get(code, 0)

    def add(self, code: str, n: int) -> None:
        with self._lock:
            self._free[code] = self.free(code) + n

    def reserve(self, lines: tuple[Line, ...]) -> None:
        with self._lock:
            for l in lines:                         # first look at all lines
                if self.free(l.code) < l.count:
                    raise ValueError(f"only {self.free(l.code)} x {l.name}")
            for l in lines:                         # then take all
                self.add(l.code, -l.count)

    def give_back(self, lines: tuple[Line, ...]) -> None:
        for l in lines:
            self.add(l.code, l.count)
```

`reserve` looks at **all** lines first and only then takes them. So an order never holds a lamp while the desk is missing.

## Write: the shop
```java
interface Payment {
    boolean pay(int orderId, int cents);
    void refund(int orderId);
}

class Shop {
    private final Map<String, Product> catalogue = new ConcurrentHashMap<>();
    private final Map<Integer, Order> orders = new ConcurrentHashMap<>();
    private final List<Consumer<Order>> listeners = new CopyOnWriteArrayList<>();
    private final AtomicInteger lastId = new AtomicInteger(1000);
    private final Stock stock;
    private final Payment payment;

    Shop(Stock stock, Payment payment) { this.stock = stock; this.payment = payment; }

    void put(Product p) { catalogue.put(p.code(), p); }
    void onChange(Consumer<Order> listener) { listeners.add(listener); }
    List<Product> find(Predicate<Product> filter) {
        return catalogue.values().stream().filter(filter).toList();
    }
    List<Order> ordersOf(String customer) {
        return orders.values().stream().filter(o -> o.customer.equals(customer)).toList();
    }

    Order order(String customer, Map<String, Integer> cart) {
        List<Line> lines = new ArrayList<>();
        cart.forEach((code, n) -> {
            Product p = catalogue.get(code);
            lines.add(new Line(code, p.name(), p.price(), n));
        });
        Order order = new Order(lastId.incrementAndGet(), customer, lines);
        stock.reserve(order.lines);                      // step 1
        orders.put(order.id, order);                     // written down before paying
        if (payment.pay(order.id, order.total())) {      // step 2
            move(order, Status.PAID);
        } else {
            move(order, Status.REFUSED);
            stock.giveBack(order.lines);                 // undo step 1
        }
        return order;
    }
    void send(int id) { move(orders.get(id), Status.SENT); }
    void cancel(int id) {
        Order order = orders.get(id);
        move(order, Status.CANCELLED);                   // only one caller gets past this
        stock.giveBack(order.lines);
        payment.refund(id);
    }
    private void move(Order order, Status next) {
        order.move(next);
        listeners.forEach(l -> l.accept(order));
    }
}
```
```python
class Payment(Protocol):
    def pay(self, order_id: int, cents: int) -> bool: ...
    def refund(self, order_id: int) -> None: ...

class Shop:
    def __init__(self, stock: Stock, payment: Payment) -> None:
        self._catalogue: dict[str, Product] = {}
        self._orders: dict[int, Order] = {}
        self._listeners: list[Callable[[Order], None]] = []
        self._ids = count(1001)
        self._stock = stock
        self._payment = payment

    def put(self, p: Product) -> None:
        self._catalogue[p.code] = p

    def on_change(self, listener: Callable[[Order], None]) -> None:
        self._listeners.append(listener)

    def find(self, wanted: Callable[[Product], bool]) -> list[Product]:
        return [p for p in list(self._catalogue.values()) if wanted(p)]

    def orders_of(self, customer: str) -> list[Order]:
        return [o for o in list(self._orders.values()) if o.customer == customer]

    def order(self, customer: str, cart: dict[str, int]) -> Order:
        lines = []
        for code, n in cart.items():
            p = self._catalogue[code]
            lines.append(Line(code, p.name, p.price, n))
        order = Order(next(self._ids), customer, lines)
        self._stock.reserve(order.lines)                    # step 1
        self._orders[order.id] = order                      # written down before paying
        if self._payment.pay(order.id, order.total()):      # step 2
            self._move(order, Status.PAID)
        else:
            self._move(order, Status.REFUSED)
            self._stock.give_back(order.lines)              # undo step 1
        return order

    def send(self, id: int) -> None:
        self._move(self._orders[id], Status.SENT)

    def cancel(self, id: int) -> None:
        order = self._orders[id]
        self._move(order, Status.CANCELLED)                 # only one caller gets past this
        self._stock.give_back(order.lines)
        self._payment.refund(id)

    def _move(self, order: Order, next: Status) -> None:
        order.move(next)
        for listener in self._listeners:
            listener(order)
```

::useq The card says no
Cara:actor | shop: Shop | stock: Stock | card: Payment
0>1: order(2 lamps)
1>2: reserve(lines)
2-->1: kept
1>3: pay(1003, 80.00)
3-->1: no
1>2: giveBack(lines)
2-->1: free again
1-->0: order 1003, REFUSED
::

```java
class TestCard implements Payment {
    boolean works = true;
    public boolean pay(int orderId, int cents) { return works; }
    public void refund(int orderId) { System.out.println("money back for " + orderId); }
}
Stock stock = new Stock();
stock.add("L1", 3);
TestCard card = new TestCard();
Shop shop = new Shop(stock, card);
shop.put(new Product("L1", "lamp", 4000));
shop.onChange(o -> System.out.println(o.customer + ": " + o.id + " " + o.status()));

System.out.println("below 50.00: " + shop.find(p -> p.price() < 5000).size());
Order first = shop.order("Anna", Map.of("L1", 1));
try { shop.order("Ben", Map.of("L1", 3)); }
catch (IllegalStateException e) { System.out.println("Ben: " + e.getMessage()); }
card.works = false;
shop.order("Cara", Map.of("L1", 2));
card.works = true;
System.out.println("lamps free: " + stock.free("L1"));
shop.put(new Product("L1", "lamp", 5500));            // a new price
System.out.println("Anna paid " + shop.ordersOf("Anna").get(0).total());
shop.send(first.id);
try { shop.cancel(first.id); }
catch (IllegalStateException e) { System.out.println(e.getMessage()); }
shop.cancel(shop.order("Dev", Map.of("L1", 1)).id);

List<Line> lamp = List.of(new Line("L1", "lamp", 4000, 1));     // 2 lamps are left
List<Future<?>> tries = new ArrayList<>();
try (ExecutorService pool = Executors.newFixedThreadPool(8)) {
    for (int i = 0; i < 20; i++) tries.add(pool.submit(() -> stock.reserve(lamp)));
}
long got = tries.stream().filter(f -> f.state() == Future.State.SUCCESS).count();
System.out.println(got + " of 20 guests got a lamp");
```
```python
class TestCard:
    works = True

    def pay(self, order_id: int, cents: int) -> bool:
        return self.works

    def refund(self, order_id: int) -> None:
        print("money back for", order_id)

stock = Stock()
stock.add("L1", 3)
card = TestCard()
shop = Shop(stock, card)
shop.put(Product("L1", "lamp", 4000))
shop.on_change(lambda o: print(f"{o.customer}: {o.id} {o.status.name}"))

print("below 50.00:", len(shop.find(lambda p: p.price < 5000)))
first = shop.order("Anna", {"L1": 1})
try:
    shop.order("Ben", {"L1": 3})
except ValueError as error:
    print("Ben:", error)
card.works = False
shop.order("Cara", {"L1": 2})
card.works = True
print("lamps free:", stock.free("L1"))
shop.put(Product("L1", "lamp", 5500))          # a new price
print("Anna paid", shop.orders_of("Anna")[0].total())
shop.send(first.id)
try:
    shop.cancel(first.id)
except ValueError as error:
    print(error)
shop.cancel(shop.order("Dev", {"L1": 1}).id)

lamp = (Line("L1", "lamp", 4000, 1),)                   # 2 lamps are left
with ThreadPoolExecutor(8) as pool:
    tries = [pool.submit(stock.reserve, lamp) for _ in range(20)]
print(sum(t.exception() is None for t in tries), "of 20 guests got a lamp")
```
```text
below 50.00: 1
Anna: 1001 PAID
Ben: only 2 x lamp
Cara: 1003 REFUSED
lamps free: 2
Anna paid 4000
Anna: 1001 SENT
1001 is SENT, not CANCELLED
Dev: 1004 PAID
Dev: 1004 CANCELLED
money back for 1004
2 of 20 guests got a lamp
```

## Change: two people at once
Two guests and the last lamp: `reserve` checks and takes under one lock, so one of them hears "only 0". The other danger is one order in two hands:

::lanes Anna cancels while the warehouse sends
x: 0, 1, 2, 3, 4
lane Warehouse :: 0-1 PAID to SENT:ok; 1-3 parcel leaves:ok
lane Anna :: 0-1 waits; 1-3 cancel: is SENT, refused:hot
mark 1: only one move wins
::

That is also why `cancel` **first** moves the order and **then** gives the pieces back. The other way round, two quick clicks would give the same lamp back twice.

> warn: What if the card service gives no answer at all? Then nobody knows if the money was taken, so do not give the pieces back yet. The order is written down as NEW. A job asks again later with the same order number. This number is the **idempotency key**: the same payment is never made twice.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Search by name **and** price | conditions that can be combined, see [File system](design-file-system.html)
{tcp} The customer sends the parcel back | new states RETURNING and RETURNED in the table
{warm} Reserved pieces, but the customer never pays | a reservation with an end time, see [Movie booking](design-movie-booking.html)
::

## How to say it
> "I cut the problem down to placing an order. The shop is a facade over catalogue, stock and payment. I reserve all pieces first, because that is easy to undo. Then I take the money, and if the card says no, I give the pieces back: a small saga with compensation. The order copies name and price. A table says which state may follow which, and the check is atomic, so an order is never both sent and cancelled."

## The official words
| They say | It means |
| **Checkout** | The moment when the cart becomes an order |
| **Overselling** | Selling more pieces than you have |
| **Orchestrator** | The class that leads all steps of the saga, here `Shop` |
| **Aggregate** | The order with its lines: they change only through the order |

!! Cut the big question down. The heart is: cart becomes order.
!! Easy to undo first, hard to undo last. Every step has a way back (saga).
!! An order copies name and price. It does not point at the product of today.

?? Why reserve before paying and not after?
Otherwise the money may be taken while the last piece is already gone. Giving back a piece is easy, giving back money is not.
?? What is compensation in a saga?
The step that takes back an earlier step when a later one fails. Here: give the pieces back when the card says no.
?? Why does an order line copy the price?
The product changes later: new name, new price. An order is a paper about the past and must stay as it was.
?? Two clicks on "cancel" at the same time. Why is the lamp given back only once?
Check and change of the state are one step. The second click gets an error before it reaches the stock.
?? The payment gives no answer. Do you free the pieces?
Not yet, the money may have been taken. Ask again with the same order number, and decide when you know.

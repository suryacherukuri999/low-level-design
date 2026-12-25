title: Design a stock exchange
sum: Two sorted queues that look at each other: buyers on one side, sellers on the other. And money that is put aside before it can be spent twice.
words: stock exchange broker trading order book matching engine limit order market order buy sell price time priority partial fill cancel portfolio account hold low level design
code: stock stock stock
---
People want to buy and sell shares, small parts of a company. The exchange brings them together. The core is one small class, the **order book**, with two sorted queues. The rest is accounts and care with money.

> ex: Two lines in front of the clerk|At a market stall stand two lines. On the left people who want to sell apples, **the cheapest first**. On the right people who want to buy, **the highest offer first**. The clerk only looks at the two people in front. If the buyer offers at least what the seller wants, they trade. If not, both wait, and everybody behind them has no chance anyway.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} Which kinds of orders? | "Buy or sell, a number of shares, and a limit: the worst price I accept." | an order with a side and a limit
{hot} Who is first? | "The best price. At the same price, the older one." | sorted by price, then by time
{hot} Can a part of an order be done? | "Yes." | an order knows how many are left
{good} At which price? | "The price of the order that was waiting." | the new one never sets the price
{hot} Can I spend my money twice? | "No!" | put it aside when the order is placed
{good} Can I cancel? | "Yes, what is still open." | give the rest back
::

## Draw: the order book
::cells The book of the share TREE
row sellers want: 10.10 Ben 5:ok, 10.10 Anna 3, 10.20 Anna 5
row buyers offer: 10.00 Dev 4:ok, 9.80 Eve 10
note: Best seller 10.10, best buyer 10.00. Nobody agrees, so all wait.
::

The gap between 10.00 and 10.10 is called the **spread**. Ben and Anna want the same price, but Ben was earlier, so Ben is first. This rule is called **price-time priority**.

Now Cara comes: "buy 7, at most 10.15".

::steps What the book does with Cara's order
Look at the first seller, Ben 5 at 10.10 | 10.10 is not more than 10.15, trade 5 | 2 left
Look at the next seller, Anna 3 at 10.10 | trade 2, Anna keeps 1 in the book | 0 left
Cara's order is complete | Cara pays 7 × 10.10 = 70.70, not 71.05 | FILLED
::

What is left of a new order takes its place in its own line and waits.

::state The life of an order
s:start@0,0 | OPEN:hl@1,0 | PARTLY FILLED@2.8,0 | FILLED:ok@4.4,0 | CANCELLED:dim@2.8,1.4
s > OPEN
OPEN > PARTLY FILLED: some shares
PARTLY FILLED > FILLED: the last share
OPEN > CANCELLED: cancel
PARTLY FILLED > CANCELLED: cancel the rest
::

::uml The classes
Exchange:hl@0,0 | - accounts: Map | - books: Map of share to Book | + place(who, side, share, n, limit) | + cancel(order)
Book:new@1.9,0 | - buyers: sorted queue | - sellers: sorted queue | + add(order): List of Trade
Account@0,1.7 | - cents: int | - shares: Map | + change(cents, share, n)
Order:ok@1.4,1.7 | + who, side, share | + limit: int | + left: int
record Trade@2.6,1.7 | + buy, sell: Order | + price, count
Exchange *--> 0..* Book: one per share
Exchange *--> 0..* Account
Book o--> 0..* Order
Book ..> Trade: makes
::

## Write: the book
A **heap** (Java `PriorityQueue`, Python `heapq`) always gives the smallest element first. For sellers we sort by price, for buyers by minus price. At the same price the smaller number, so the older order, comes first.

```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

enum Side { BUY, SELL }

class Order {
    final int number;                       // smaller is older
    final String who, share;
    final Side side;
    final int limit;                        // cents
    int left;                               // shares still open

    Order(int number, String who, Side side, String share, int count, int limit) {
        this.number = number;
        this.who = who;
        this.side = side;
        this.share = share;
        this.left = count;
        this.limit = limit;
    }
}
record Trade(Order buy, Order sell, int price, int count) { }

class Book {
    private final Queue<Order> sellers = new PriorityQueue<>(
        Comparator.comparing((Order o) -> o.limit).thenComparing(o -> o.number));
    private final Queue<Order> buyers = new PriorityQueue<>(
        Comparator.comparing((Order o) -> -o.limit).thenComparing(o -> o.number));

    List<Trade> add(Order o) {
        boolean buys = o.side == Side.BUY;
        Queue<Order> others = buys ? sellers : buyers;
        List<Trade> trades = new ArrayList<>();
        while (o.left > 0 && !others.isEmpty()) {
            Order first = others.peek();
            if (first.left == 0) { others.poll(); continue; }       // done or cancelled
            if (buys ? first.limit > o.limit : first.limit < o.limit) break;
            int n = Math.min(o.left, first.left);
            o.left -= n;
            first.left -= n;
            trades.add(new Trade(buys ? o : first, buys ? first : o, first.limit, n));
        }
        if (o.left > 0) (buys ? buyers : sellers).add(o);
        return trades;
    }
}
```
```python
import heapq
import random
from collections import Counter
from dataclasses import dataclass
from enum import Enum, auto
from itertools import count as numbers
from threading import RLock, Thread

class Side(Enum):
    BUY = auto()
    SELL = auto()

@dataclass
class Order:
    number: int                 # smaller is older
    who: str
    side: Side
    share: str
    left: int                   # shares still open
    limit: int                  # cents

@dataclass(frozen=True)
class Trade:
    buy: Order
    sell: Order
    price: int
    count: int

class Book:
    def __init__(self) -> None:
        self._sellers: list[tuple[int, int, Order]] = []    # price, number, order
        self._buyers: list[tuple[int, int, Order]] = []     # minus price, number, order

    def add(self, o: Order) -> list[Trade]:
        buys = o.side is Side.BUY
        others = self._sellers if buys else self._buyers
        trades = []
        while o.left and others:
            first = others[0][2]
            if first.left == 0:                 # done or cancelled
                heapq.heappop(others)
                continue
            if first.limit > o.limit if buys else first.limit < o.limit:
                break
            n = min(o.left, first.left)
            o.left -= n
            first.left -= n
            buy, sell = (o, first) if buys else (first, o)
            trades.append(Trade(buy, sell, first.limit, n))
        if o.left:
            if buys:
                heapq.heappush(self._buyers, (-o.limit, o.number, o))
            else:
                heapq.heappush(self._sellers, (o.limit, o.number, o))
        return trades
```

A cancelled order is not searched in the heap, that would be slow. Its `left` becomes 0, and when it comes to the front one day, it is thrown away. This trick is called **lazy deletion**.

## Write: money that cannot be spent twice
Cara has 100.00 and places two orders for 70.00 each. If both find a seller, 40.00 are missing. So the money leaves Cara's free balance **when the order is placed**, not when the trade happens. The same for shares: whoever sells puts them aside first.

::cells Cara's 100.00 while the first order runs
row before: free 100.00:ok
row order 7 at 10.15: free 28.95:ok, put aside 71.05:warm
row trade 7 at 10.10: free 29.30:ok, paid 70.70:hot
note: The limit was 10.15, the price 10.10. The difference 7 × 0.05 = 0.35 comes back.
::

```java
class Account {
    private int cents;
    private final Map<String, Integer> shares = new HashMap<>();

    synchronized void change(int moreCents, String share, int moreShares) {
        int newCents = cents + moreCents;
        int newShares = shares.getOrDefault(share, 0) + moreShares;
        if (newCents < 0 || newShares < 0) throw new IllegalStateException("not enough");
        cents = newCents;
        shares.put(share, newShares);
    }
    synchronized int cents() { return cents; }
    synchronized int shares(String share) { return shares.getOrDefault(share, 0); }
}

class Exchange {
    private final Map<String, Account> accounts = new ConcurrentHashMap<>();
    private final Map<String, Book> books = new ConcurrentHashMap<>();
    private final AtomicInteger numbers = new AtomicInteger();

    Account account(String who) {
        return accounts.computeIfAbsent(who, w -> new Account());
    }

    Order place(String who, Side side, String share, int count, int limit) {
        if (side == Side.BUY) account(who).change(-count * limit, share, 0);    // put aside
        else account(who).change(0, share, -count);
        Book book = books.computeIfAbsent(share, s -> new Book());
        synchronized (book) {
            Order o = new Order(numbers.incrementAndGet(), who, side, share, count, limit);
            for (Trade t : book.add(o)) {
                int back = (t.buy().limit - t.price()) * t.count();
                account(t.buy().who).change(back, share, t.count());
                account(t.sell().who).change(t.price() * t.count(), share, 0);
            }
            return o;
        }
    }
    void cancel(Order o) {
        synchronized (books.get(o.share)) {
            int rest = o.left;
            o.left = 0;
            if (o.side == Side.BUY) account(o.who).change(rest * o.limit, o.share, 0);
            else account(o.who).change(0, o.share, rest);
        }
    }
}
```
```python
class Account:
    def __init__(self) -> None:
        self.cents = 0
        self.shares: Counter[str] = Counter()
        self._lock = RLock()

    def change(self, more_cents: int, share: str, more_shares: int) -> None:
        with self._lock:
            if self.cents + more_cents < 0 or self.shares[share] + more_shares < 0:
                raise ValueError("not enough")
            self.cents += more_cents
            self.shares[share] += more_shares

class Exchange:
    def __init__(self) -> None:
        self._accounts: dict[str, Account] = {}
        self._books: dict[str, tuple[Book, RLock]] = {}
        self._numbers = numbers(1)
        self._lock = RLock()

    def account(self, who: str) -> Account:
        with self._lock:
            return self._accounts.setdefault(who, Account())

    def place(self, who: str, side: Side, share: str, count: int, limit: int) -> Order:
        if side is Side.BUY:
            self.account(who).change(-count * limit, share, 0)      # put aside
        else:
            self.account(who).change(0, share, -count)
        with self._lock:
            book, lock = self._books.setdefault(share, (Book(), RLock()))
        with lock:
            o = Order(next(self._numbers), who, side, share, count, limit)
            for t in book.add(o):
                back = (t.buy.limit - t.price) * t.count
                self.account(t.buy.who).change(back, share, t.count)
                self.account(t.sell.who).change(t.price * t.count, share, 0)
            return o

    def cancel(self, o: Order) -> None:
        with self._books[o.share][1]:
            rest, o.left = o.left, 0
            if o.side is Side.BUY:
                self.account(o.who).change(rest * o.limit, o.share, 0)
            else:
                self.account(o.who).change(0, o.share, rest)
```

```java
Exchange x = new Exchange();
x.account("Anna").change(0, "TREE", 8);
x.account("Ben").change(0, "TREE", 5);
x.account("Cara").change(10000, "TREE", 0);
x.place("Anna", Side.SELL, "TREE", 5, 1020);
x.place("Ben", Side.SELL, "TREE", 5, 1010);
Order annas = x.place("Anna", Side.SELL, "TREE", 3, 1010);
x.place("Cara", Side.BUY, "TREE", 7, 1015);
Account cara = x.account("Cara");
System.out.println("Cara: " + cara.cents() + " cents, " + cara.shares("TREE") + " shares");
System.out.println("Ben: " + x.account("Ben").cents() + ", Anna: "
    + x.account("Anna").cents() + ", Anna's order has " + annas.left + " left");
Order low = x.place("Cara", Side.BUY, "TREE", 10, 200);
try { x.place("Cara", Side.BUY, "TREE", 10, 200); }
catch (IllegalStateException e) { System.out.println("second order: " + e.getMessage()); }
x.cancel(low);
System.out.println("after cancel: " + cara.cents());

Exchange busy = new Exchange();
for (int p = 0; p < 4; p++) busy.account("p" + p).change(1_000_000, "TREE", 1000);
Thread[] traders = new Thread[4];
for (int p = 0; p < 4; p++) {
    String who = "p" + p;
    Random dice = new Random(p);
    traders[p] = new Thread(() -> {
        for (int i = 0; i < 1000; i++) {
            Side side = dice.nextBoolean() ? Side.BUY : Side.SELL;
            int count = 1 + dice.nextInt(9), limit = 90 + dice.nextInt(20);
            busy.cancel(busy.place(who, side, "TREE", count, limit));
        }
    });
    traders[p].start();
}
for (Thread t : traders) t.join();
int cents = 0, shares = 0;
for (int p = 0; p < 4; p++) {
    cents += busy.account("p" + p).cents();
    shares += busy.account("p" + p).shares("TREE");
}
System.out.println("still " + cents + " cents and " + shares + " shares");
```
```python
x = Exchange()
x.account("Anna").change(0, "TREE", 8)
x.account("Ben").change(0, "TREE", 5)
x.account("Cara").change(10000, "TREE", 0)
x.place("Anna", Side.SELL, "TREE", 5, 1020)
x.place("Ben", Side.SELL, "TREE", 5, 1010)
annas = x.place("Anna", Side.SELL, "TREE", 3, 1010)
x.place("Cara", Side.BUY, "TREE", 7, 1015)
cara = x.account("Cara")
print(f"Cara: {cara.cents} cents, {cara.shares['TREE']} shares")
print(f"Ben: {x.account('Ben').cents}, Anna: {x.account('Anna').cents}, "
      f"Anna's order has {annas.left} left")
low = x.place("Cara", Side.BUY, "TREE", 10, 200)
try:
    x.place("Cara", Side.BUY, "TREE", 10, 200)
except ValueError as error:
    print("second order:", error)
x.cancel(low)
print("after cancel:", cara.cents)

busy = Exchange()
people = [f"p{p}" for p in range(4)]
for name in people:
    busy.account(name).change(1_000_000, "TREE", 1000)

def trade(who: str) -> None:
    dice = random.Random(who)
    for _ in range(1000):
        side = dice.choice((Side.BUY, Side.SELL))
        o = busy.place(who, side, "TREE", dice.randint(1, 9), dice.randint(90, 109))
        busy.cancel(o)

traders = [Thread(target=trade, args=(name,)) for name in people]
for t in traders:
    t.start()
for t in traders:
    t.join()
total = sum(busy.account(name).cents for name in people)
shares = sum(busy.account(name).shares["TREE"] for name in people)
print(f"still {total} cents and {shares} shares")
```
```text
Cara: 2930 cents, 7 shares
Ben: 5050, Anna: 2020, Anna's order has 1 left
second order: not enough
after cancel: 2930
still 4000000 cents and 4000 shares
```

The last line is the test that counts. Four threads place and cancel 4,000 orders, and **no cent and no share** was lost or made.

::useq One order, from the button to the trade
Cara:actor | x: Exchange | a: Cara's account | b: Book TREE
0>1: place(BUY, 7, 10.15)
1>2: put aside 71.05
2-->1: ok
1>3: add(order)
3>3: trade 5 with Ben, 2 with Anna
3-->1: two trades
1>2: +7 shares, 0.35 back
2-->1: ok
1-->0: order, 0 left
::

## Change
There is one lock per share. Trades in TREE and in LAKE run side by side. Inside one book everything goes one after the other, and that is wanted: "who was first" must have one clear answer. `cancel` takes the same lock, so an order is either traded or cancelled, never both.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} "Buy now, any price" (market order) | a limit that is always good enough, and what is left is dropped, not put in the book
{good} Tell people about trades and prices | listeners, called after the lock is free, see [Observer](observer.html)
{tcp} "Sell if the price falls to 9.00" (stop order) | a second list, sorted by this price. When a trade reaches it, the order goes to the book
{tcp} Nothing may be lost if the program stops | write each order to a file first, then handle it. After the start play the file again
{hot} A million orders a second | one thread per book that takes orders from a queue, then no lock is needed
::

## How to say it
> "For each share there is an order book with two priority queues: sellers by lowest price, buyers by highest price, and the older order first. A new order is compared with the best one on the other side, trades as long as the prices fit, and the rest waits in the book. Money or shares are put aside when the order is placed, so nothing is spent twice. One lock per book keeps the order of time clear."

## The official words
| They say | It means |
| **Matching engine** | The part that brings buyers and sellers together |
| **Partial fill** | Only a part of the order was traded |
| **Bid, ask** | The highest price offered, the lowest price wanted |

!! Two sorted queues. Only the two orders in front can trade.
!! Best price first, then the older one: price-time priority.
!! Put money and shares aside when the order is placed, give back what was not used.

?? Cara offers 10.15 and Ben wants 10.10. What is the price of the trade?
10.10. The order that was waiting sets the price. Cara gets the difference back.
?? Two sellers want the same price. Who sells first?
The older order. The number of the order decides, because it grows with time.
?? Why is the money taken when the order is placed and not at the trade?
Otherwise one could place many orders with the same money. If two of them trade, the money is missing.
?? How do you cancel an order deep inside a heap?
Set its open count to 0 and leave it there. When it comes to the front, it is thrown away. That is lazy deletion.
?? Why is it fine that one book is not handled by many threads at once?
The order of arrival decides who trades, so it must be one after the other. Different shares have different books and run side by side.

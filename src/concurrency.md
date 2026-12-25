title: Concurrency in a design question: a method in five steps
sum: "What if two people click at the same time?" How to find the dangerous place, pick the right tool and say it in three sentences.
words: concurrency thread safety interview race check then act per object lock optimistic locking version compare and set hold timeout deadlock test idempotent
code: stock version
---
In nearly every design interview this question comes: *"And what if two people do it at the same moment?"* The official word for this is **concurrency**. You know [threads](threads.html) and [locks](locks.html) already. Here you learn how to use them in a design: where to look, what to choose, what to say.

> ex: Two hands, one last poster|A small shop sells signed posters. One is left. Anna and Ben reach for it at the same time. In the shop only one hand can hold it. In a program both get "congratulations", if nobody has thought about it.

## The method
::steps Five steps, two minutes
Find what is shared and changes | seats, stock, balance, the queue | what
Find "look, then act" | is it free? then take it | where
Choose what to lock | the whole, or only this one thing | how much
Choose the tool | lock, atomic, version, queue | with what
Check for two locks | same order for everybody | deadlock
::

Do not say "I make everything synchronized". Say **which** two steps must not be separated.

## Steps 1 and 2: the dangerous place
Look for a question that is followed by an action.

::stack The dangerous place in well known questions
cols: design | look ... | ... then act
{hot} [Parking lot](design-parking-lot.html) | is a spot free? | put the car there
{hot} [Cinema](design-movie-booking.html) | is the seat free? | hold it
{hot} [ATM](design-atm.html) | is there enough money? | take it off
{hot} [Rate limiter](design-rate-limiter.html) | fewer than 100 calls? | count one more
{hot} [Cache](design-lru-cache.html) | is the key there? | move it to the front
{hot} [Singleton](singleton.html) | is there an object? | make one
::

## Step 3: lock the small thing, not the big one
The poster shop has many articles. Whoever buys a mug must not wait for somebody who buys a poster. So **each article gets its own lock**.

::uml The lock lives where the data lives
Shop@0,0 | - items: Map | + buy(name): boolean
Item:hl@1.8,0 | - left: int | + take(): boolean | + putBack()
Shop *--> 1..* Item
note N1@3.4,0 | take() looks and takes in one step, under the lock of this one item
N1 .. Item
::

```java
import java.util.*;

class Item {
    private int left;
    Item(int left) { this.left = left; }

    synchronized boolean take() {                         // look and take in one step
        if (left == 0) return false;
        left--;
        return true;
    }
    synchronized void putBack() { left++; }
    synchronized int left() { return left; }
}

class Shop {
    private final Map<String, Item> items;                // the map itself never changes
    Shop(Map<String, Integer> stock) {
        Map<String, Item> m = new HashMap<>();
        stock.forEach((name, n) -> m.put(name, new Item(n)));
        items = Map.copyOf(m);
    }
    boolean buy(String name) { return items.get(name).take(); }
    int left(String name) { return items.get(name).left(); }
}

Shop shop = new Shop(Map.of("poster", 5, "mug", 100));
var winners = Collections.synchronizedList(new ArrayList<Integer>());
List<Thread> buyers = new ArrayList<>();
for (int i = 0; i < 50; i++) {                            // 50 people, 5 posters
    int me = i;
    buyers.add(new Thread(() -> { if (shop.buy("poster")) winners.add(me); }));
}
for (Thread t : buyers) t.start();
for (Thread t : buyers) t.join();
System.out.println("sold: " + winners.size() + ", left: " + shop.left("poster"));
```
```python
import threading

class Item:
    def __init__(self, left: int) -> None:
        self._left = left
        self._lock = threading.Lock()

    def take(self) -> bool:
        with self._lock:  # look and take in one step
            if self._left == 0:
                return False
            self._left -= 1
            return True

    def put_back(self) -> None:
        with self._lock:
            self._left += 1

    def left(self) -> int:
        with self._lock:
            return self._left

class Shop:
    def __init__(self, stock: dict[str, int]) -> None:
        self._items = {name: Item(n) for name, n in stock.items()}  # never changes

    def buy(self, name: str) -> bool:
        return self._items[name].take()

    def left(self, name: str) -> int:
        return self._items[name].left()

shop = Shop({"poster": 5, "mug": 100})
winners: list[int] = []

def buyer(me: int) -> None:
    if shop.buy("poster"):
        winners.append(me)

buyers = [threading.Thread(target=buyer, args=(i,)) for i in range(50)]
for t in buyers:  # 50 people, 5 posters
    t.start()
for t in buyers:
    t.join()
print(f"sold: {len(winners)}, left: {shop.left('poster')}")
```
```text
sold: 5, left: 0
```

The demo is also the **test** you can offer: "I start 50 threads for 5 posters and check that exactly 5 win."

::bars 1,000 purchases of 2 ms each, spread over 10 articles
one lock for the shop | 1,000 × 2 ms = 2,000 ms | 2000 | hot
one lock per article | 100 × 2 ms = 200 ms | 200 | good
::

## Step 4: which tool?
::stack Five tools, and when to take which
cols: tool | good when | example
{good} Lock per object | a short step in one program | seat, stock, account
{good} Ready class | one number or one entry | page counter with `AtomicInteger`, a shared table with `ConcurrentHashMap`
{tcp} Version number | conflicts are rare, or the data is in a database | edit a text, change a booking
{tcp} One worker with a queue | many small orders for one thing | logger, printer, order book
{warm} A hold with a time limit | a person thinks in between (paying) | cinema seat for 10 minutes
::

## The version trick, without waiting
With a lock you say: "Nobody else may enter while I work." That is *pessimistic*. The other way is *optimistic*: everybody works, and at the end you check whether somebody was faster.

Each thing gets a **version number**. You may only write if the number is still the one you have read.

```java
record Page(String text, int version) { }

class Wiki {
    private Page page = new Page("Hello", 1);
    synchronized Page read() { return page; }

    /** Writes only if nobody else has written since "seen" was read. */
    synchronized boolean write(String text, int seen) {
        if (page.version() != seen) return false;         // somebody was faster
        page = new Page(text, seen + 1);
        return true;
    }
}

Wiki wiki = new Wiki();
Page anna = wiki.read(), ben = wiki.read();               // both see version 1
System.out.println("Anna: " + wiki.write(anna.text() + " world", anna.version()));
System.out.println("Ben:  " + wiki.write(ben.text() + " Ben", ben.version()));
ben = wiki.read();                                        // read again, try again
System.out.println("Ben:  " + wiki.write(ben.text() + ", Ben here", ben.version()));
System.out.println(wiki.read().text() + " (version " + wiki.read().version() + ")");
```
```python
import threading
from dataclasses import dataclass

@dataclass(frozen=True)
class Page:
    text: str
    version: int

class Wiki:
    def __init__(self) -> None:
        self._page = Page("Hello", 1)
        self._lock = threading.Lock()

    def read(self) -> Page:
        with self._lock:
            return self._page

    def write(self, text: str, seen: int) -> bool:
        """Writes only if nobody else has written since "seen" was read."""
        with self._lock:
            if self._page.version != seen:
                return False  # somebody was faster
            self._page = Page(text, seen + 1)
            return True

wiki = Wiki()
anna, ben = wiki.read(), wiki.read()  # both see version 1
print(f"Anna: {str(wiki.write(anna.text + ' world', anna.version)).lower()}")
print(f"Ben:  {str(wiki.write(ben.text + ' Ben', ben.version)).lower()}")
ben = wiki.read()  # read again, try again
print(f"Ben:  {str(wiki.write(ben.text + ', Ben here', ben.version)).lower()}")
print(f"{wiki.read().text} (version {wiki.read().version})")
```
```text
Anna: true
Ben:  false
Ben:  true
Hello world, Ben here (version 3)
```

::useq Ben is refused, reads again, and nothing is lost
Anna:actor | w: Wiki | Ben:actor
0>1: read()
1-->0: "Hello", version 1
2>1: read()
1-->2: "Hello", version 1
0>1: write(..., seen 1)
1-->0: true, now version 2
2>1: write(..., seen 1)
1-->2: false, too late
2: reads again, tries again
::

The lock in this class is held only for a tiny moment, not while Anna is thinking and typing. In a database the same trick is one line: `UPDATE page SET ... WHERE id = 7 AND version = 1`. If no row was changed, somebody was faster.

## When a person thinks in between
You cannot hold a lock while somebody looks for a credit card. Use a **state** instead: held, until a certain time.

::state A seat that waits for payment
FREE:ok@0,0 | HELD:hl@2,0 | SOLD@4,0
FREE > HELD: hold(10 min)
HELD > SOLD: paid in time
HELD > FREE: time is up, or cancelled
::

The lock is needed only for the short steps between the states. The full code is in [Design a cinema booking](design-movie-booking.html).

## Step 5: more than one thing at once
Anna wants a poster **and** a mug, both or nothing. Two articles, two locks: danger of a [deadlock](locks.html). Two answers:

- Take the locks in a fixed order, for example by name: always mug before poster.
- Or take one after the other, and **give back** what you have if the second fails. That is what `putBack()` is for.

::activity Both or nothing, without two locks at once
s:start@0,0 | take the mug@1,0 | ok?:d@2.1,0 | take the poster@3.3,0 | ok, too?:d@3.3,1.3
sold:ok@4.6,1.3 | put the mug back:hl@2.1,1.3 | sorry:bad@1,1.3
s > take the mug
take the mug > ok?
ok? > take the poster: [yes]
ok? > sorry: [no]
take the poster > ok, too?
ok, too? > sold: [yes]
ok, too? > put the mug back: [no]
put the mug back > sorry
::

> warn: The same click twice|The network is slow, Anna clicks again. Now one person buys twice. No lock helps against that. Give each order a number that the page makes only once. If the number comes a second time, answer with the first result. This is called *idempotent*.

> tip: Three sentences for the interview|"The dangerous place is look and take in `take()`. I lock it per article, so different articles do not wait for each other. The payment happens outside the lock, the article is only held for ten minutes."

## The official words
| They say | It means |
| **Race condition** | Two threads look at the same time, and both think they were first |
| **Critical section** | The steps that only one thread at a time may do |
| **Optimistic locking, pessimistic locking** | Check at the end, or lock at the beginning |
| **Fine-grained, coarse-grained** | Many small locks, or one big one |
| **Compare and swap (CAS)** | The processor's own step: write only if nothing has changed |
| **Idempotency key** | The number that the page makes only once for each order |

!! Find the place where a question is followed by an action. These two steps belong under one lock.
!! Lock the smallest thing that makes the step safe: this seat, this article, this account.
!! While a person thinks, use a held state with a time limit, never a lock.

?? What do you look for first in a design?
Data that is shared and changes, and in it the places "look, then act".
?? Why one lock per article instead of one for the shop?
Buyers of different articles then do not wait for each other.
?? How does the version trick work?
You read the thing with its version number. You may write only if the number is still the same. Otherwise you read again and try again.
?? Why can you not hold a lock during a payment?
It takes minutes, and everybody else would wait. Use a held state with an end time.
?? How do you show that your solution is right?
Start many threads for few things, for example 50 buyers for 5 posters, and check that exactly 5 win.

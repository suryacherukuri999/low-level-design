title: Design an online auction
sum: The highest bid wins, but only if it is high enough, in time, and first. A clock from outside, one lock for each thing, and bids that the computer makes for you.
words: online auction system ebay bid bidder highest bid increment reserve price end time sniping proxy bidding automatic bid observer outbid notification facade history low level design
code: hall hall hall
---
Somebody sells an old bicycle. People offer money until the time is over, and the highest offer wins. The classes are easy. The interviewer wants to see two moments: **two bids in the same second**, and **a bid in the last second**.

> ex: Going once, going twice|In the village hall a person with a wooden hammer sells old things. "Thirty for the lamp! Going once, going twice ..." Then a hand goes up: "Thirty-five!" The counting starts again from the beginning. Only when no hand goes up any more, the hammer falls. After that no hand counts, not even one with a thousand.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} How much more must a new bid be? | "At least 1.00 more." | one check in one place
{hot} Two people offer the same? | "The first one leads." | the second one is simply too low
{hot} A bid in the last seconds? | "Then the end moves, so that others can answer." | the end time can change
{good} Who is told? | "The person who was outbid, and all at the end." | listeners
{good} Can we see all old bids? | "Yes." | a list that only grows
{tcp} Can the computer bid for me? | "Later." | say how it would fit in
{warm} Payment, delivery? | "Not now." | leave out
::

## Draw
::uml The classes
AuctionHouse:hl@0,0 | - auctions: List of Auction | - clock | + open(...): Auction | + bid(auction, person, cents) | + closeEnded()
Auction:ok@1.6,0 | + thing, seller | - end: second | - closed: boolean | + bid(person, cents, now): Bid | + lowest(): int | + close(now): boolean
record Bid:new@1.6,1.9 | + person | + cents | + second
interface Listener@0,1.9 | + outbid(person, auction) | + ended(auction)
AuctionHouse *--> 0..* Auction
Auction *--> 0..* Bid: history
AuctionHouse --> 0..* Listener: tells
::

The people never talk to each other, only to the auction. It is a [Mediator](mediator.html). And `Bid` earns a class of its own: the auction never changes one field "highest". It **adds** a bid to a list. The last one is the highest, and the history comes for free.

::cells The bids for the bicycle
row person: Anna, Ben, Anna, Ben:ok
row money: 40.00, 50.00, 52.00, 60.00:ok
row second: 5, 20, 50, 70:ok
note: The list only grows, and each bid is at least 1.00 above the one before. So the last one leads.
::

::state An auction
s:start@0,0 | OPEN@1,0 | CLOSED:ok@2.7,0
s > OPEN
OPEN > OPEN: good bid
OPEN > CLOSED: time is over
::

## Write: one auction
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.function.IntSupplier;

record Bid(String person, int cents, int second) { }

class Auction {
    static final int STEP = 100, EXTRA = 30;            // 1.00 more, 30 seconds more
    final String thing, seller;
    private final int start;                            // the lowest first bid
    private final List<Bid> bids = new ArrayList<>();
    private int end;
    private boolean closed = false;

    Auction(String thing, String seller, int start, int end) {
        this.thing = thing; this.seller = seller; this.start = start; this.end = end;
    }
    synchronized Optional<Bid> bid(String person, int cents, int now) {
        if (closed || now >= end) throw new IllegalStateException("the auction is over");
        if (person.equals(seller)) throw new IllegalArgumentException("this is yours");
        if (cents < lowest()) throw new IllegalArgumentException("at least " + lowest());
        Optional<Bid> before = best();
        bids.add(new Bid(person, cents, now));
        end = Math.max(end, now + EXTRA);               // others get time to answer
        return before;                                  // this person was outbid
    }
    synchronized int lowest() { return best().map(b -> b.cents() + STEP).orElse(start); }
    synchronized Optional<Bid> best() {
        return bids.isEmpty() ? Optional.empty() : Optional.of(bids.get(bids.size() - 1));
    }
    synchronized List<Bid> history() { return List.copyOf(bids); }
    synchronized boolean close(int now) {               // true for one caller only
        if (closed || now < end) return false;
        closed = true;
        return true;
    }
}
```
```python
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from itertools import count
from threading import RLock
from typing import Protocol

@dataclass(frozen=True)
class Bid:
    person: str
    cents: int
    second: int

class Auction:
    STEP, EXTRA = 100, 30                           # 1.00 more, 30 seconds more

    def __init__(self, thing: str, seller: str, start: int, end: int) -> None:
        self.thing = thing
        self.seller = seller
        self._start = start                         # the lowest first bid
        self._bids: list[Bid] = []
        self._end = end
        self._closed = False
        self._lock = RLock()

    def bid(self, person: str, cents: int, now: int) -> Bid | None:
        with self._lock:
            if self._closed or now >= self._end:
                raise ValueError("the auction is over")
            if person == self.seller:
                raise ValueError("this is yours")
            if cents < self.lowest():
                raise ValueError(f"at least {self.lowest()}")
            before = self.best()
            self._bids.append(Bid(person, cents, now))
            self._end = max(self._end, now + self.EXTRA)    # others get time to answer
            return before                           # this person was outbid

    def lowest(self) -> int:
        best = self.best()
        return best.cents + self.STEP if best else self._start

    def best(self) -> Bid | None:
        with self._lock:
            return self._bids[-1] if self._bids else None

    def history(self) -> list[Bid]:
        with self._lock:
            return list(self._bids)

    def close(self, now: int) -> bool:              # true for one caller only
        with self._lock:
            if self._closed or now < self._end:
                return False
            self._closed = True
            return True
```

The auction does not look at a clock. It gets the time as `now`. So a test can play a whole evening in a millisecond.

::lanes A late bid moves the end
x: second 0, 20, 40, 60, 80, 100
lane at the start :: 0-3 ends at 60
lane bid at 50 :: 0-4 ends at 80:warm
lane bid at 70 :: 0-5 ends at 100:ok
::

Without this rule everybody waits until the last second, and the fastest computer wins. This trick is called **sniping**. With the rule there is always time for an answer, as in the village hall.

## Write: the house
```java
interface Listener {
    void outbid(String person, Auction auction);
    void ended(Auction auction);
}

class AuctionHouse {
    private final List<Auction> auctions = new CopyOnWriteArrayList<>();
    private final List<Listener> listeners = new CopyOnWriteArrayList<>();
    private final IntSupplier clock;                    // seconds, handed in

    AuctionHouse(IntSupplier clock) { this.clock = clock; }

    void add(Listener listener) { listeners.add(listener); }

    Auction open(String thing, String seller, int start, int seconds) {
        Auction a = new Auction(thing, seller, start, clock.getAsInt() + seconds);
        auctions.add(a);
        return a;
    }
    void bid(Auction a, String person, int cents) {
        Optional<Bid> before = a.bid(person, cents, clock.getAsInt());  // under the lock
        before.map(Bid::person).filter(old -> !old.equals(person))      // after the lock
            .ifPresent(old -> listeners.forEach(l -> l.outbid(old, a)));
    }
    void closeEnded() {                                 // a job calls this every second
        for (Auction a : auctions)
            if (a.close(clock.getAsInt())) listeners.forEach(l -> l.ended(a));
    }
}
```
```python
class Listener(Protocol):
    def outbid(self, person: str, auction: Auction) -> None: ...
    def ended(self, auction: Auction) -> None: ...

class AuctionHouse:
    def __init__(self, clock: Callable[[], int]) -> None:
        self._auctions: list[Auction] = []
        self._listeners: list[Listener] = []
        self._clock = clock                         # seconds, handed in

    def add(self, listener: Listener) -> None:
        self._listeners.append(listener)

    def open(self, thing: str, seller: str, start: int, seconds: int) -> Auction:
        a = Auction(thing, seller, start, self._clock() + seconds)
        self._auctions.append(a)
        return a

    def bid(self, a: Auction, person: str, cents: int) -> None:
        before = a.bid(person, cents, self._clock())        # under the lock
        if before and before.person != person:              # after the lock
            for l in self._listeners:
                l.outbid(before.person, a)

    def close_ended(self) -> None:                  # a job calls this every second
        for a in list(self._auctions):
            if a.close(self._clock()):
                for l in self._listeners:
                    l.ended(a)
```

```java
class Printer implements Listener {
    public void outbid(String person, Auction a) {
        System.out.println(person + " was outbid: " + a.best().get().cents());
    }
    public void ended(Auction a) {
        System.out.println(a.thing + ": " + a.best()
            .map(b -> b.person() + " pays " + b.cents()).orElse("nobody wanted it"));
    }
}
int[] now = {0};
AuctionHouse house = new AuctionHouse(() -> now[0]);
house.add(new Printer());
Auction bicycle = house.open("bicycle", "Eve", 4000, 60);
Auction vase = house.open("vase", "Eve", 900, 60);

now[0] = 5;
house.bid(bicycle, "Anna", 4000);
try { house.bid(bicycle, "Ben", 4050); }
catch (IllegalArgumentException e) { System.out.println("Ben: " + e.getMessage()); }
now[0] = 20;
house.bid(bicycle, "Ben", 5000);
now[0] = 50;
house.bid(bicycle, "Anna", 5200);
now[0] = 65;
house.closeEnded();                                     // the bicycle has time until 80
now[0] = 70;
house.bid(bicycle, "Ben", 6000);
now[0] = 100;
try { house.bid(bicycle, "Anna", 99900); }
catch (IllegalStateException e) { System.out.println("Anna: " + e.getMessage()); }
house.closeEnded();
house.closeEnded();                                     // says nothing a second time
System.out.println(bicycle.history().size() + " bids in the history");

Auction lamp = house.open("lamp", "Eve", 500, 60);
List<Future<?>> tries = new ArrayList<>();
try (ExecutorService pool = Executors.newFixedThreadPool(8)) {
    for (int i = 0; i < 20; i++) {
        String person = "guest " + i;
        tries.add(pool.submit(() -> house.bid(lamp, person, 1000)));
    }
}
long good = tries.stream().filter(f -> f.state() == Future.State.SUCCESS).count();
System.out.println(good + " of 20 equal bids counts");
```
```python
class Printer:
    def outbid(self, person: str, a: Auction) -> None:
        best = a.best()
        print(f"{person} was outbid: {best.cents if best else 0}")

    def ended(self, a: Auction) -> None:
        best = a.best()
        end = f"{best.person} pays {best.cents}" if best else "nobody wanted it"
        print(f"{a.thing}: {end}")

now = [0]
house = AuctionHouse(lambda: now[0])
house.add(Printer())
bicycle = house.open("bicycle", "Eve", 4000, 60)
vase = house.open("vase", "Eve", 900, 60)

now[0] = 5
house.bid(bicycle, "Anna", 4000)
try:
    house.bid(bicycle, "Ben", 4050)
except ValueError as error:
    print("Ben:", error)
now[0] = 20
house.bid(bicycle, "Ben", 5000)
now[0] = 50
house.bid(bicycle, "Anna", 5200)
now[0] = 65
house.close_ended()                                 # the bicycle has time until 80
now[0] = 70
house.bid(bicycle, "Ben", 6000)
now[0] = 100
try:
    house.bid(bicycle, "Anna", 99900)
except ValueError as error:
    print("Anna:", error)
house.close_ended()
house.close_ended()                                 # says nothing a second time
print(len(bicycle.history()), "bids in the history")

lamp = house.open("lamp", "Eve", 500, 60)
with ThreadPoolExecutor(8) as pool:
    tries = [pool.submit(house.bid, lamp, f"guest {i}", 1000) for i in range(20)]
print(sum(t.exception() is None for t in tries), "of 20 equal bids counts")
```
```text
Ben: at least 4100
Anna was outbid: 5000
Ben was outbid: 5200
vase: nobody wanted it
Anna was outbid: 6000
Anna: the auction is over
bicycle: Ben pays 6000
4 bids in the history
1 of 20 equal bids counts
```

## Change: two people, one second
::useq Two bids of 10.00 for the lamp
Anna:actor | lamp: Auction | Ben:actor
0>1: bid(10.00)
2>1: bid(10.00)
2: waits for the lock
1-->0: you lead
1-->2: at least 11.00
::

Without the lock both would read "nobody has bid yet", both would think that 10.00 is enough, and both would land in the list. That is a **race condition** of the kind "check, then act". The lock makes the check and the adding **one** step. Each auction has its own lock, so bids for the lamp never wait for the bicycle.

**The last second.** A job calls `closeEnded` every second. What if the job is late? Nothing bad happens, because `bid` itself compares the time with the end. The job only tells the people. The clock decides.

**Telling takes time.** A mail can need a second. So `bid` gives back who was outbid, and the house tells that person **after** the lock is free.

## Change: the computer bids for you
You go to sleep and say: "Up to 50.00, please." The computer then bids for you, but never more than needed. The official name is **proxy bidding**. You could play it step by step, 31, 32, 33. Faster is one rule: the price is the **second highest limit plus one step**, but not more than the highest limit.

::stack Four people set a limit, the start price is 20.00
cols: who sets a limit | price now | who leads
{good} Anna: 50.00 | 20.00 | Anna
{good} Ben: 40.00 | 41.00 | Anna, Ben is outbid at once
{hot} Cara: 60.00 | 51.00 | Cara
{warm} Dev: 60.00 | 60.00 | Cara, because this limit came first
::

::stack What else the interviewer may ask
cols: new wish | what changes
{good} The seller has a secret lowest price | (reserve price) compare it with the best bid in `close`
{good} "Buy now for 80.00" | a method that adds a last bid and closes, under the same lock
{tcp} The price falls until somebody says yes | (Dutch auction) the rule for a good bid becomes a [Strategy](strategy.html)
{warm} Thousands watch the last minute | one topic for each auction, see [Publish and subscribe](design-pub-sub.html)
::

## How to say it
> "An auction owns its list of bids, and the last bid is the highest. `bid` checks time, person and money and adds the bid in one step, under the lock of this auction. So two equal bids cannot both win. A bid in the last 30 seconds moves the end, which stops sniping. The end is decided by the clock that is passed in. A job only closes and tells people. Listeners are called outside the lock."

## The official words
| They say | It means |
| **Minimum increment** | The smallest step between two bids, here 1.00 |
| **Soft close** | The end moves after a late bid, against sniping |
| **English auction** | The usual kind: the price goes up, the highest bid wins |
| **Atomic** | Checking and adding are one step |
| **Append-only** | The list of bids only grows |
| **Observer pattern** | Listeners hear "outbid" and "ended" |

!! Checking a bid and adding it must be one step. One lock for each auction.
!! The clock decides, not the job. A late job may tell people late, but no late bid counts.
!! Add bids to a list instead of changing one field. Then history and leader come for free.

?? Two people bid 10.00 at the same moment. Who leads?
The one who gets the lock first. The second bid is checked after that and hears "at least 11.00".
?? The job that closes auctions stops for ten seconds. Can somebody still bid?
No. The method `bid` compares the time with the end by itself. Only the messages come later.
?? Why does the end move after a late bid?
So that the others can answer. Otherwise all people wait for the last second, and the fastest computer wins (sniping).
?? Anna's limit is 50.00, Ben's is 40.00, the step is 1.00. What is the price?
41.00, and Anna leads. The price is the second highest limit plus one step.
?? Why are listeners not called inside the lock?
A listener may be slow, for example a mail. All other bids for this thing would have to wait for it.

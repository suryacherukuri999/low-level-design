title: Design a cinema booking system
sum: Film, show and seat are three things. A seat is held for ten minutes, then sold or free again, and a payment that comes too late is paid back.
words: movie ticket booking system bookmyshow cinema theater screen show seat hold lock expiry double booking price strategy payment facade refund low level design
code: cinema cinema cinema
---
You choose a film, click on two seats, pay, and get your tickets. The hard part lies between the click and the money. You need some minutes to find your card. In these minutes the seats must not go to somebody else. But they must also not stay blocked for ever, if you close the page and go to sleep.

> ex: A towel on the deckchair|At this pool a towel keeps a chair for 30 minutes. If the guest comes back in time, all is fine. If not, the next guest may put the towel aside and take the chair. Nobody has to walk around with a watch. It is enough that the **next** guest looks how old the towel is.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} What do people search for? | "A film title in a city." | film, show, cinema
{hot} How long does the page keep my seats? | "10 minutes." | a hold with an end time
{hot} I want 3 seats, one is taken? | "Then you get none of them." | check all, then take all
{hot} The money arrives after 11 minutes? | "Sell, if the seats are still there. Else pay it back." | check again after paying
{good} Do all seats cost the same? | "Couch seats cost more, evenings too. Rules change." | a price rule as an object
{tcp} How do people pay? | "In several ways." | an interface
::

## Name: film, show, seat
Many beginners write `seat.taken = true`. But seat A1 is taken on Friday and free on Saturday. A seat is only a chair. What can be taken is **a seat in one show**.

::tree One film, two shows, the same chair
Film "The long road", 118 minutes
  Show Friday 20:00 in Graz
    A1: SOLD*
    A2: HELD by Ben
    A3: FREE
  Show Saturday 17:00 in Graz
    A1: FREE
    A2: FREE
::

So the show knows which of its seats are held or sold. The seat itself never changes, and it can be a small record.

::state One seat in one show
s:start@0,0 | FREE@0.9,0 | HELD:hl@2.3,0 | SOLD:ok@3.6,0
s > FREE
FREE > HELD: click
HELD > SOLD: paid
HELD > FREE: 10 minutes are over
::

## Draw
::uml The classes
Booking:hl@0,0 | + find(title, city): List | + hold(show, guest, codes) | + buy(show, hold): boolean
Show:ok@1.3,0 | + film, city, hour | - holds: Map | - sold: Set | + hold(...): Hold | + sell(hold): boolean
record Hold:new@2.3,0 | + guest | + seats, cents | + until: minute
interface PriceRule@0,1.7 | + price(show, seat): int
interface Payment@0.9,1.7 | + pay(...): boolean | + refund(...)
record Film@1.6,1.7 | + title | + minutes
record Seat@2.3,1.7 | + code | + couch: boolean
Booking *--> 0..* Show
Show *--> 0..* Hold
Show *--> 1..* Seat
Show --> 1 Film
Booking --> 1 PriceRule
Booking --> 1 Payment
::

`Booking` is the [Facade](facade.html) for the web page. The price rule is a [Strategy](strategy.html).

## Write: one show
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.function.IntSupplier;

record Film(String title, int minutes) { }
record Seat(String code, boolean couch) { }
record Hold(String guest, List<Seat> seats, int cents, int until) { }

interface PriceRule { int price(Show show, Seat seat); }

class Show {
    final Film film;
    final String city;
    final int hour;
    private final Map<String, Seat> seats = new TreeMap<>();
    private final Map<Seat, Hold> holds = new HashMap<>();
    private final Set<Seat> sold = new HashSet<>();

    Show(Film film, String city, int hour, List<Seat> all) {
        this.film = film; this.city = city; this.hour = hour;
        for (Seat s : all) seats.put(s.code(), s);
    }
    synchronized List<String> free(int now) {
        return seats.values().stream().filter(s -> isFree(s, now)).map(Seat::code).toList();
    }
    synchronized Hold hold(String guest, Set<String> codes, PriceRule rule, int now) {
        List<Seat> wanted = new ArrayList<>();
        int cents = 0;
        for (String code : new TreeSet<>(codes)) {          // look at all seats first
            Seat s = seats.get(code);
            if (s == null || !isFree(s, now))
                throw new IllegalStateException(code + " is not free");
            wanted.add(s);
            cents += rule.price(this, s);
        }
        Hold hold = new Hold(guest, wanted, cents, now + 10);
        for (Seat s : wanted) holds.put(s, hold);           // then take all
        return hold;
    }
    synchronized boolean sell(Hold hold) {
        for (Seat s : hold.seats())
            if (holds.get(s) != hold) return false;         // somebody else has it now
        for (Seat s : hold.seats()) { holds.remove(s); sold.add(s); }
        return true;
    }
    private boolean isFree(Seat s, int now) {
        Hold h = holds.get(s);
        return !sold.contains(s) && (h == null || h.until() <= now);
    }
}
```
```python
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from threading import Lock
from typing import Protocol

@dataclass(frozen=True)
class Film:
    title: str
    minutes: int

@dataclass(frozen=True)
class Seat:
    code: str
    couch: bool

@dataclass(frozen=True)
class Hold:
    guest: str
    seats: tuple[Seat, ...]
    cents: int
    until: int

class Show:
    def __init__(self, film: Film, city: str, hour: int, seats: list[Seat]) -> None:
        self.film = film
        self.city = city
        self.hour = hour
        self._seats = {s.code: s for s in seats}
        self._holds: dict[Seat, Hold] = {}
        self._sold: set[Seat] = set()
        self._lock = Lock()

    def free(self, now: int) -> list[str]:
        with self._lock:
            return [s.code for s in self._seats.values() if self._is_free(s, now)]

    def hold(self, guest: str, codes: set[str], rule: "PriceRule", now: int) -> Hold:
        with self._lock:
            wanted = []
            for code in sorted(codes):                  # look at all seats first
                s = self._seats.get(code)
                if s is None or not self._is_free(s, now):
                    raise ValueError(f"{code} is not free")
                wanted.append(s)
            cents = sum(rule(self, s) for s in wanted)
            hold = Hold(guest, tuple(wanted), cents, now + 10)
            for s in wanted:                            # then take all
                self._holds[s] = hold
            return hold

    def sell(self, hold: Hold) -> bool:
        with self._lock:
            if any(self._holds.get(s) is not hold for s in hold.seats):
                return False                            # somebody else has it now
            for s in hold.seats:
                del self._holds[s]
                self._sold.add(s)
            return True

    def _is_free(self, s: Seat, now: int) -> bool:
        h = self._holds.get(s)
        return s not in self._sold and (h is None or h.until <= now)

PriceRule = Callable[[Show, Seat], int]
```

Look at `isFree`. An old hold is not deleted by a timer. The next guest sees that its time is over, and simply puts a new hold on top, like the new towel on the chair. This is called **lazy expiry**.

::cells All or nothing: Ben wants A2, A3 and B1
row seat: A1, A2, A3, B1, B2
row before: Anna, free:dim, free:dim, Anna:hot, free:dim
row after: Anna, free:dim, free:dim, Anna, free:dim
note: B1 is not free, so A2 and A3 stay free too. Ben wants three seats or none.
::

## Write: hold, pay, sell
```java
interface Payment {
    boolean pay(String guest, int cents);
    void refund(String guest, int cents);
}

class Booking {
    private final List<Show> shows = new CopyOnWriteArrayList<>();
    private final PriceRule rule;
    private final Payment payment;
    private final IntSupplier clock;                        // minutes, handed in

    Booking(PriceRule rule, Payment payment, IntSupplier clock) {
        this.rule = rule; this.payment = payment; this.clock = clock;
    }
    void add(Show show) { shows.add(show); }
    List<Show> find(String title, String city) {
        return shows.stream()
            .filter(s -> s.film.title().equals(title) && s.city.equals(city)).toList();
    }
    Hold hold(Show show, String guest, Set<String> codes) {
        return show.hold(guest, codes, rule, clock.getAsInt());
    }
    boolean buy(Show show, Hold hold) {
        if (hold.until() <= clock.getAsInt()) return false;             // too late to start
        if (!payment.pay(hold.guest(), hold.cents())) return false;     // slow, so no lock
        if (show.sell(hold)) return true;
        payment.refund(hold.guest(), hold.cents());
        return false;
    }
}
```
```python
class Payment(Protocol):
    def pay(self, guest: str, cents: int) -> bool: ...
    def refund(self, guest: str, cents: int) -> None: ...

class Booking:
    def __init__(self, rule: PriceRule, payment: Payment,
                 clock: Callable[[], int]) -> None:
        self._shows: list[Show] = []
        self._rule = rule
        self._payment = payment
        self._clock = clock                             # minutes, handed in

    def add(self, show: Show) -> None:
        self._shows.append(show)

    def find(self, title: str, city: str) -> list[Show]:
        return [s for s in self._shows if s.film.title == title and s.city == city]

    def hold(self, show: Show, guest: str, codes: set[str]) -> Hold:
        return show.hold(guest, codes, self._rule, self._clock())

    def buy(self, show: Show, hold: Hold) -> bool:
        if hold.until <= self._clock():
            return False                                # too late to start
        if not self._payment.pay(hold.guest, hold.cents):       # slow, so no lock
            return False
        if show.sell(hold):
            return True
        self._payment.refund(hold.guest, hold.cents)
        return False
```

```java
class TestCard implements Payment {
    Runnable meanwhile = () -> { };                     // happens while the card is slow
    public boolean pay(String guest, int cents) { meanwhile.run(); return true; }
    public void refund(String guest, int cents) {
        System.out.println("money back for " + guest + ": " + cents);
    }
}
int[] now = {0};
TestCard card = new TestCard();
PriceRule byKind = (show, seat) -> seat.couch() ? 1800 : 1200;
PriceRule evening = (show, seat) -> byKind.price(show, seat) + (show.hour >= 18 ? 200 : 0);
Booking booking = new Booking(evening, card, () -> now[0]);
Show friday = new Show(new Film("The long road", 118), "Graz", 20, List.of(
    new Seat("A1", false), new Seat("A2", false), new Seat("A3", false),
    new Seat("B1", true), new Seat("B2", true)));
booking.add(friday);

System.out.println("shows: " + booking.find("The long road", "Graz").size());
Hold anna = booking.hold(friday, "Anna", Set.of("A1", "B1"));
System.out.println("Anna pays " + anna.cents());
try { booking.hold(friday, "Ben", Set.of("A2", "A3", "B1")); }
catch (IllegalStateException e) { System.out.println("Ben: " + e.getMessage()); }
System.out.println("Anna: " + (booking.buy(friday, anna) ? "sold" : "no seats"));
System.out.println("free: " + String.join(" ", friday.free(now[0])));

Hold ben = booking.hold(friday, "Ben", Set.of("A2"));
now[0] = 9;                                             // one minute is left
card.meanwhile = () -> { now[0] = 12; booking.hold(friday, "Cara", Set.of("A2")); };
System.out.println("Ben: " + (booking.buy(friday, ben) ? "sold" : "no seats"));

List<Future<Hold>> tries = new ArrayList<>();
try (ExecutorService pool = Executors.newFixedThreadPool(8)) {
    for (int i = 0; i < 20; i++)
        tries.add(pool.submit(() -> booking.hold(friday, "guest", Set.of("A3"))));
}
long got = tries.stream().filter(f -> f.state() == Future.State.SUCCESS).count();
System.out.println(got + " of 20 guests holds A3");
```
```python
class TestCard:
    def __init__(self) -> None:
        self.meanwhile: Callable[[], None] = lambda: None   # while the card is slow

    def pay(self, guest: str, cents: int) -> bool:
        self.meanwhile()
        return True

    def refund(self, guest: str, cents: int) -> None:
        print(f"money back for {guest}: {cents}")

now = [0]
card = TestCard()

def by_kind(show: Show, seat: Seat) -> int:
    return 1800 if seat.couch else 1200

def evening(show: Show, seat: Seat) -> int:
    return by_kind(show, seat) + (200 if show.hour >= 18 else 0)

booking = Booking(evening, card, lambda: now[0])
friday = Show(Film("The long road", 118), "Graz", 20, [
    Seat("A1", False), Seat("A2", False), Seat("A3", False),
    Seat("B1", True), Seat("B2", True)])
booking.add(friday)

print("shows:", len(booking.find("The long road", "Graz")))
anna = booking.hold(friday, "Anna", {"A1", "B1"})
print("Anna pays", anna.cents)
try:
    booking.hold(friday, "Ben", {"A2", "A3", "B1"})
except ValueError as error:
    print("Ben:", error)
print("Anna:", "sold" if booking.buy(friday, anna) else "no seats")
print("free:", " ".join(friday.free(now[0])))

ben = booking.hold(friday, "Ben", {"A2"})
now[0] = 9                                              # one minute is left

def slow() -> None:
    now[0] = 12
    booking.hold(friday, "Cara", {"A2"})

card.meanwhile = slow
print("Ben:", "sold" if booking.buy(friday, ben) else "no seats")

with ThreadPoolExecutor(8) as pool:
    tries = [pool.submit(booking.hold, friday, "guest", {"A3"}) for _ in range(20)]
print(sum(t.exception() is None for t in tries), "of 20 guests holds A3")
```
```text
shows: 1
Anna pays 3400
Ben: B1 is not free
Anna: sold
free: A2 A3 B2
money back for Ben: 1400
Ben: no seats
1 of 20 guests holds A3
```

::useq The good way
Anna:actor | booking: Booking | friday: Show | card: Payment
0>1: hold(friday, A1, B1)
1>2: hold(Anna, A1, B1, minute 0)
2-->1: hold until minute 10
1-->0: please pay 34.00
0>1: buy(friday, hold)
1>3: pay(Anna, 34.00)
3-->1: ok
1>2: sell(hold)
2-->1: yes, still in place
1-->0: sold
::

## Change: when two people act at once
**Two clicks on the same seat.** `hold` checks and takes under one lock. There is one lock **per show**, not one for the whole house, so Friday never waits for Saturday.

**A payment that takes too long.** Paying can take many seconds. If you kept the lock for so long, the whole show would stand still. So `buy` pays **without** the lock and looks again afterwards:

::lanes Ben pays too slowly
x: minute 8, 9, 10, 11, 12, 13
lane Ben :: 0-2 holds A2:ok; 2-4 still paying:warm; 4-5 money back:hot
lane Cara :: 3-5 holds A2:ok
mark 2: the 10 minutes are over
::

If Cara had not come, the seat would still carry Ben's hold, and Ben would get the ticket although it was late. Only a **new** hold pushes an old one out.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Cheaper on Mondays, or for children | one more price rule around the others, see [Decorator](decorator.html)
{good} A cinema with several screens | a class `Screen` owns the seats, and the show points to its screen
{good} Give a ticket back | a move from SOLD to FREE and a refund
{tcp} Show everybody live which seats are gone | listeners on the show, see [Observer](observer.html)
{hot} The program runs on five servers | a lock in memory is not enough. The database must refuse a second row for the same show and seat (unique key)
::

## How to say it
> "A seat is taken for one show, so the show owns the holds. A hold belongs to a guest and has an end time. I check all wanted seats first and then take all, under one lock per show. Expiry is lazy: a hold that is over counts as free when the next guest looks. I pay outside the lock. After the payment I check that the hold is still in place, and if not, I refund. The clock and the price rule are passed in."

## The official words
| They say | It means |
| **Double booking** | Two guests get the same seat |
| **Showtime, screening** | Other words for the show |
| **TTL (time to live)** | How long a hold is valid, here ten minutes |
| **Race condition** | Two guests both see the seat as free |
| **Critical section** | Checking and taking the seats: one guest at a time |
| **Unique constraint** | Another name for the unique key in the database |

!! Film, show and seat are three things. A seat is taken in one show, not for ever.
!! A hold has an end time. When it is over, the next guest may simply take the seat.
!! Pay without the lock, then check again. If the seat is gone, give the money back.

?? Why is `taken` not a field of the seat?
The same chair is used in many shows. It can be sold on Friday and free on Saturday. So the show keeps the state.
?? Why is no timer needed to clean up old holds?
The check itself looks at the end time. An old hold counts as free, and a new hold replaces it.
?? Why do you not keep the lock while the guest pays?
Paying can take a minute. All other guests of the show would have to wait, even for other seats.
?? The money arrives after 12 minutes. What are the two cases?
If nobody took the seats, the hold is still in place and they are sold. If somebody did, the money goes back.
?? Why one lock per show?
Two guests can only fight for seats in the same show. One lock for everything would make all shows wait for each other.

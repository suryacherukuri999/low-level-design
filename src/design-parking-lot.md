title: Design a parking lot
sum: The most asked design question of all. Sizes, spots, tickets, a price rule, and two cars that want the last spot.
words: parking lot garage spot size vehicle ticket price fee floors gates allocation strategy display observer low level design
code: park park
---
Cars come, get a ticket and a spot, stay some hours, pay and leave. If you learn only one design question by heart, take this one. It is asked everywhere, and many other questions are the same in other clothes: lockers, meeting rooms, hotel rooms, rental cars.

> ex: Shoes in a bowling hall|You ask for shoes in size 40. If all 40s are gone, a 42 also works, a 38 does not. The person at the counter does not search through all the shelves. The free shoes stand sorted by size, so they take the first pair of the right shelf. You get a number, and you pay when you bring the shoes back.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} Which vehicles? | "Motorbikes, cars, vans." | three sizes
{hot} May a bike stand on a car's spot? | "Yes, if no small spot is free." | look at the bigger sizes too
{good} One floor? | "Several floors, 2,000 spots." | a spot knows its floor
{hot} What does it cost? | "Per started hour, depends on the size. It will change." | a price rule as an object
{hot} How many entrances? | "Four, at the same time." | two cars, one last spot
{tcp} Is there a display? | "Yes, free spots per size." | listeners
{warm} Booking, electric cars? | "Later." | leave out
::

## Name
::cells Sorted in two minutes
row class: ParkingLot:hot
row record: Spot:ok, Ticket:ok
row enum: Size:new
row rule: PriceRule:new
row only a value: plate, floor, vehicle
::

**Why no family of vehicles?** Many answers begin with the classes `Car`, `Motorbike` and `Van`. Ask what a vehicle *does* here. Nothing. It only has a size and a number plate. So `Size` is enough. If the interviewer wants the classes, add them, but say why you began without.

The interesting thing is the **ticket**: which vehicle stands on which spot since when. It is born at the entrance and ends at the exit.

## Draw
::uml Step 1: spots and tickets
record Ticket:hl@0,0 | + number: int | + plate: String | + size: Size | + spot: Spot | + since: minutes
record Spot@1.8,0 | + floor: int | + number: int | + size: Size
enum Size:new@3.5,0 | SMALL | MEDIUM | LARGE
Ticket --> 1 Spot: stands on
Spot --> 1 Size
::

How do we find a free spot? The simple way walks through all 2,000 spots at every car. Better: like the shelves in the bowling hall, keep the free spots **sorted by size**, one queue for each size.

::cells Free spots, one queue per size
row SMALL: 1-07:ok, 2-11:ok
row MEDIUM: (empty):hot
row LARGE: 1-90:ok, 2-93:ok, 3-90:ok
note: A car needs MEDIUM. That queue is empty, so it gets the first LARGE spot, 1-90.
::

At most three looks, however big the lot is.

::uml Step 2: the lot around it
ParkingLot:hl@0,0.4 | - free: Map of Size to Queue | - tickets: Map | - clock | + enter(plate, size): Ticket or nothing | + leave(number): int
record Ticket:dim@2.1,0
record Spot:dim@2.1,0.6
interface PriceRule:new@2.1,1.2 | + cents(size, minutes): int
interface Display:new@2.1,2 | + free(size, count)
ParkingLot --> 0..* Ticket: open tickets
ParkingLot *--> 1..* Spot
ParkingLot --> 1 PriceRule: asks
ParkingLot --> 0..* Display: tells
::

::useq A car comes and goes
Anna:actor | p: ParkingLot | r: PriceRule
0>1: enter("AN-1", MEDIUM)
1>1: MEDIUM empty, take LARGE 1-90
1-->0: ticket 17
0: two and a half hours later
0>1: leave(17)
1>1: ticket out of the map
1>2: cents(MEDIUM, 150)
2-->1: 3 started hours, 600
1>1: 1-90 back into its queue
1-->0: 600 cents
::

Anna pays for the size of the **car**, not for the bigger spot. That was not Anna's fault. A small detail, but ask it.

## Write
```java
import java.util.*;
import java.util.function.IntSupplier;

enum Size { SMALL, MEDIUM, LARGE }

record Spot(int floor, int number, Size size) {
    @Override public String toString() { return floor + "-" + number; }
}
record Ticket(int number, String plate, Size size, Spot spot, int since) { }

interface PriceRule { int cents(Size size, int minutes); }
interface Display { void free(Size size, int count); }

class ParkingLot {
    private final Map<Size, Deque<Spot>> free = new EnumMap<>(Size.class);
    private final Map<Integer, Ticket> tickets = new HashMap<>();
    private final List<Display> displays = new ArrayList<>();
    private final PriceRule price;
    private final IntSupplier clock;                      // minutes, handed in from outside
    private int lastNumber = 0;

    ParkingLot(List<Spot> spots, PriceRule price, IntSupplier clock) {
        for (Size s : Size.values()) free.put(s, new ArrayDeque<>());
        for (Spot s : spots) free.get(s.size()).addLast(s);
        this.price = price;
        this.clock = clock;
    }
    synchronized void show(Display d) { displays.add(d); }

    synchronized Optional<Ticket> enter(String plate, Size size) {
        for (Size s : Size.values()) {
            boolean tooSmall = s.compareTo(size) < 0;
            if (tooSmall || free.get(s).isEmpty()) continue;
            Spot spot = free.get(s).pollFirst();
            Ticket t = new Ticket(++lastNumber, plate, size, spot, clock.getAsInt());
            tickets.put(t.number(), t);
            tell(s);
            return Optional.of(t);
        }
        return Optional.empty();                          // nothing fits
    }
    synchronized int leave(int number) {
        Ticket t = tickets.remove(number);
        if (t == null) throw new IllegalArgumentException("unknown ticket " + number);
        free.get(t.spot().size()).addLast(t.spot());
        tell(t.spot().size());
        return price.cents(t.size(), clock.getAsInt() - t.since());
    }
    private void tell(Size s) {
        for (Display d : displays) d.free(s, free.get(s).size());
    }
}
```
```python
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass
from enum import IntEnum
from threading import Lock, Thread

class Size(IntEnum):
    SMALL = 1
    MEDIUM = 2
    LARGE = 3

@dataclass(frozen=True)
class Spot:
    floor: int
    number: int
    size: Size

    def __str__(self) -> str:
        return f"{self.floor}-{self.number}"

@dataclass(frozen=True)
class Ticket:
    number: int
    plate: str
    size: Size
    spot: Spot
    since: int

PriceRule = Callable[[Size, int], int]
Display = Callable[[Size, int], None]

class ParkingLot:
    def __init__(self, spots: list[Spot], price: PriceRule,
                 clock: Callable[[], int]) -> None:
        self._free: dict[Size, deque[Spot]] = {s: deque() for s in Size}
        for spot in spots:
            self._free[spot.size].append(spot)
        self._tickets: dict[int, Ticket] = {}
        self._displays: list[Display] = []
        self._price = price
        self._clock = clock  # minutes, handed in from outside
        self._last_number = 0
        self._lock = Lock()

    def show(self, d: Display) -> None:
        with self._lock:
            self._displays.append(d)

    def enter(self, plate: str, size: Size) -> Ticket | None:
        with self._lock:
            for s in Size:
                if s < size or not self._free[s]:  # too small or full
                    continue
                spot = self._free[s].popleft()
                self._last_number += 1
                t = Ticket(self._last_number, plate, size, spot, self._clock())
                self._tickets[t.number] = t
                self._tell(s)
                return t
            return None  # nothing fits

    def leave(self, number: int) -> int:
        with self._lock:
            t = self._tickets.pop(number, None)
            if t is None:
                raise ValueError(f"unknown ticket {number}")
            self._free[t.spot.size].append(t.spot)
            self._tell(t.spot.size)
            return self._price(t.size, self._clock() - t.since)

    def _tell(self, s: Size) -> None:
        for d in self._displays:
            d(s, len(self._free[s]))
```

The demo has a clock that we move by hand. At the end twenty cars come at the same time.

```java
int[] minute = {0};
Map<Size, Integer> cents = Map.of(Size.SMALL, 100, Size.MEDIUM, 200, Size.LARGE, 400);
PriceRule perHour = (size, minutes) -> {
    int hours = Math.max(1, (minutes + 59) / 60);         // every started hour counts
    return hours * cents.get(size);
};
ParkingLot lot = new ParkingLot(List.of(new Spot(1, 7, Size.SMALL),
    new Spot(1, 40, Size.MEDIUM), new Spot(1, 90, Size.LARGE)), perHour, () -> minute[0]);
lot.show((size, n) -> System.out.println("  [display] " + size + " free: " + n));

Ticket a = lot.enter("AN-1", Size.MEDIUM).orElseThrow();
Ticket b = lot.enter("BE-2", Size.MEDIUM).orElseThrow();
System.out.println("AN-1 on " + a.spot());
System.out.println("BE-2 on " + b.spot());
Optional<Ticket> none = lot.enter("CA-3", Size.MEDIUM);
System.out.println("CA-3: " + (none.isPresent() ? "parked" : "nothing fits"));
minute[0] = 150;
System.out.println("BE-2 pays " + lot.leave(b.number()));
try { lot.leave(b.number()); }
catch (IllegalArgumentException e) { System.out.println(e.getMessage()); }

ParkingLot small = new ParkingLot(List.of(new Spot(1, 1, Size.MEDIUM),
    new Spot(1, 2, Size.MEDIUM), new Spot(1, 3, Size.LARGE)), perHour, () -> 0);
List<Thread> cars = new ArrayList<>();
List<Integer> numbers = Collections.synchronizedList(new ArrayList<>());
for (int i = 0; i < 20; i++) {
    String plate = "X-" + i;
    cars.add(new Thread(() -> small.enter(plate, Size.MEDIUM)
        .ifPresent(t -> numbers.add(t.number()))));
}
for (Thread t : cars) t.start();
for (Thread t : cars) t.join();
System.out.println("20 cars, 3 spots, tickets: " + numbers.size());
```
```python
minute = 0
CENTS = {Size.SMALL: 100, Size.MEDIUM: 200, Size.LARGE: 400}

def per_hour(size: Size, minutes: int) -> int:
    hours = max(1, (minutes + 59) // 60)  # every started hour counts
    return hours * CENTS[size]

def board(size: Size, count: int) -> None:
    print(f"  [display] {size.name} free: {count}")

spots = [Spot(1, 7, Size.SMALL), Spot(1, 40, Size.MEDIUM), Spot(1, 90, Size.LARGE)]
lot = ParkingLot(spots, per_hour, lambda: minute)
lot.show(board)

a = lot.enter("AN-1", Size.MEDIUM)
b = lot.enter("BE-2", Size.MEDIUM)
assert a and b
print(f"AN-1 on {a.spot}")
print(f"BE-2 on {b.spot}")
none = lot.enter("CA-3", Size.MEDIUM)
print(f"CA-3: {'parked' if none else 'nothing fits'}")
minute = 150
print(f"BE-2 pays {lot.leave(b.number)}")
try:
    lot.leave(b.number)
except ValueError as e:
    print(e)

three = [Spot(1, 1, Size.MEDIUM), Spot(1, 2, Size.MEDIUM), Spot(1, 3, Size.LARGE)]
small = ParkingLot(three, per_hour, lambda: 0)
numbers: list[int] = []

def drive_in(plate: str) -> None:
    t = small.enter(plate, Size.MEDIUM)
    if t:
        numbers.append(t.number)

cars = [Thread(target=drive_in, args=(f"X-{i}",)) for i in range(20)]
for c in cars:
    c.start()
for c in cars:
    c.join()
print(f"20 cars, 3 spots, tickets: {len(numbers)}")
```
```text
  [display] MEDIUM free: 0
  [display] LARGE free: 0
AN-1 on 1-40
BE-2 on 1-90
CA-3: nothing fits
  [display] LARGE free: 1
BE-2 pays 600
unknown ticket 2
20 cars, 3 spots, tickets: 3
```

## Change: four entrances
Two cars, one spot left. "Is one free?" and "take it" must be **one step**, otherwise both get spot 1-90.

::lanes Without a lock
x: 0, 1, 2, 3, 4
lane Gate 1 :: 0-1 1-90 is free:ok; 2-3 gives 1-90:warm
lane Gate 2 :: 1-2 1-90 is free:hot; 3-4 gives 1-90:hot
mark 4: two cars, one spot
::

One lock for the whole lot is enough. It is held for a few microseconds, and a barrier needs seconds. If the interviewer insists on more speed: one lock per size, always taken from small to large. And a ticket that is used twice? `leave` takes it out of the map in the same step, so the second try finds nothing.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Weekend price | another `PriceRule`
{tcp} Nearest spot first | the queue becomes a sorted set, ordered by the distance to the gate, see [Strategy](strategy.html)
{tcp} Pay at a machine, then drive out | the ticket gets the states OPEN and PAID, and 15 minutes to leave
{tcp} Electric cars | a spot has a set of features, a car asks for "charger"
{warm} Booking from home | a spot can be HELD until a time, as in the [cinema](design-movie-booking.html)
::

## How to say it
> "A ticket connects a vehicle with a spot and a start time. Free spots stand in one queue per size, so I find one with at most three looks, bigger sizes are allowed. The price is a rule behind an interface, the clock comes from outside, displays are listeners. Finding and taking a spot is one step under a lock, because there are four gates."

## The official words
| They say | It means |
| **Allocation strategy** | The rule for which free spot a car gets |
| **Fee calculation** | The price rule, often a strategy |
| **Race condition** | Two gates both see spot 1-90 as free |
| **Observer pattern** | The displays hear each change |
| **Singleton pattern** | Often named for the one lot. One object made in `main` is enough |
| **Entity** | A thing with an id and a life of its own, such as the ticket |

!! The ticket is the heart: who stands where, since when.
!! Keep the free spots sorted by size. Then nobody has to search.
!! Finding and taking the spot is one step under one lock.

?? Why is there no class for each kind of vehicle?
They would not behave differently. For this task a vehicle is only a size and a number plate.
?? How do you find a free spot fast in a lot with 2,000 spots?
One queue of free spots for each size. Look into the right size first, then into the bigger ones.
?? Why is the clock handed in from outside?
A test can move the time by hand and check the price for two and a half hours without waiting.
?? What happens when a ticket is used twice?
The first leave removes it from the map. The second one finds no ticket and is refused.
?? Is one lock for the whole lot too slow?
No. It is held for microseconds, while opening a barrier takes seconds. If needed, use one lock per size.

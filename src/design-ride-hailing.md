title: Design a ride service
sum: Find drivers near you with a grid, ask one after the other with a time limit, and never send one driver to two people.
words: uber lyft ola ride hailing taxi driver matching rider trip nearest grid geohash fare surge pricing offer accept reject timeout state machine strategy observer compare and set low level design
code: ride ride ride
---
Anna presses a button, and four minutes later a car stands at the door. In between, the program found drivers near Anna, asked one of them, and perhaps the next one. Three words are the design: **find, ask, move on**.

> ex: The taxi office with a radio|A voice in the office says: "Car 7, can you go to the station?" If car 7 says no, or if nobody answers for some seconds, the voice calls car 12. It never calls two cars for one guest. And while car 7 is thinking, nobody else in the office calls car 7.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} Can a driver say no? | "Yes, or give no answer at all." | an offer with a time limit
{hot} Do we ask many drivers at once? | "One at a time, the nearest first." | remember who was asked
{hot} How many drivers are there? | "Thousands in one city." | do not measure the way to all
{good} When is the price known? | "Before the ride. It does not change later." | the trip keeps its price
{good} Does the price depend on the hour? | "Yes, more when many people want a car." | a price rule as an object
{warm} Payment, ratings, shared rides? | "Not now." | leave out
::

## Name: find drivers without asking all
Lay a grid of squares over the city. Each square knows the drivers inside. To find drivers near Anna, look only into Anna's square and the **eight around it**.

::map Nine squares instead of the whole city
size: 60, 40
px: 640
area 0 0 10 10
area 10 0 10 10
area 20 0 10 10
area 0 10 10 10
area 10 10 10 10 [hot]
area 20 10 10 10
area 0 20 10 10
area 10 20 10 10
area 20 20 10 10
grid: 6, 4
dot 11 12 [hot] l: Anna
dot 12 8 a: Cara
dot 18 14 r: Dev
dot 45 36 r: Eve, too far
dot 52 6 r: a driver
dot 35 32 l: a driver
::

Why the eight neighbours too? Anna may stand at the edge, and the nearest car is 20 metres away in the next square. When a driver moves into another square, the driver leaves one set and joins another. This must be cheap, because every phone sends its place every few seconds.

## Name: two lives
::state A driver
s:start@0,0 | OFF:dim@0.8,0 | FREE:ok@1.9,0 | ASKED:hl@3.2,0 | DRIVING@4.4,0
s > OFF
OFF > FREE: app on
FREE > ASKED: offer
ASKED > FREE: no, or 15 s
ASKED > DRIVING: yes
DRIVING > FREE: ride is over
::

::state A trip
s:start@0,0 | SEARCHING@0.9,0 | ACCEPTED@2.2,0 | RUNNING@3.5,0
NOBODY:bad@0.9,1.1 | DONE:ok@3.5,1.1
s > SEARCHING
SEARCHING > ACCEPTED: yes
SEARCHING > NOBODY: all say no
ACCEPTED > RUNNING: get in
RUNNING > DONE: get out
::

The state ASKED is the important one. Many people forget it. Without it, a driver who is thinking about Anna still looks free, and gets Ben's ride too.

## Draw
::uml The classes
RideService:hl@0,0 | - trips: List of Trip | + request(rider, from, to): Trip | + answer(trip, driver, yes) | + tick() | + start(trip), finish(trip)
Grid:new@1.6,0 | - squares: Map | - places: Map | + put(driver, place) | + near(place): List
Driver:ok@2.8,0 | + name | - state | + change(from, to): boolean
interface FareRule@0,1.7 | + cents(distance): int
Trip@1.6,1.7 | + rider, from, to | + cents, state | + asked, driver | + until: second
RideService --> 1 Grid
RideService --> 1 FareRule
RideService *--> 0..* Trip
Grid --> 0..* Driver
Trip --> 0..1 Driver
::

## Write: driver and grid
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.function.*;

enum DriverState { OFF, FREE, ASKED, DRIVING }

record Place(int x, int y) {                            // 1 = 100 metres
    int to(Place o) { return Math.abs(x - o.x) + Math.abs(y - o.y); }
}
class Driver {
    final String name;
    private DriverState state = DriverState.FREE;
    Driver(String name) { this.name = name; }

    synchronized boolean change(DriverState from, DriverState to) {
        if (state != from) return false;                // look and change in one step
        state = to;
        return true;
    }
}
class Grid {
    private static final int SIZE = 10;                 // a square is 1 km wide
    private record Square(int x, int y) { }
    private final Map<Square, Set<Driver>> squares = new HashMap<>();
    private final Map<Driver, Place> places = new HashMap<>();

    synchronized void put(Driver d, Place p) {          // new, or moved
        Place old = places.put(d, p);
        if (old != null) squares.get(square(old)).remove(d);
        squares.computeIfAbsent(square(p), s -> new HashSet<>()).add(d);
    }
    synchronized List<Driver> near(Place p) {           // the nearest one first
        Square s = square(p);
        List<Driver> found = new ArrayList<>();
        for (int x = s.x() - 1; x <= s.x() + 1; x++)
            for (int y = s.y() - 1; y <= s.y() + 1; y++)
                found.addAll(squares.getOrDefault(new Square(x, y), Set.of()));
        found.sort(Comparator.comparingInt(d -> places.get(d).to(p)));
        return found;
    }
    private static Square square(Place p) { return new Square(p.x() / SIZE, p.y() / SIZE); }
}
```
```python
from collections import defaultdict
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from enum import Enum
from threading import RLock

class DriverState(Enum):
    OFF, FREE, ASKED, DRIVING = range(4)

@dataclass(frozen=True)
class Place:
    x: int                                          # 1 = 100 metres
    y: int

    def to(self, o: "Place") -> int:
        return abs(self.x - o.x) + abs(self.y - o.y)

class Driver:
    def __init__(self, name: str) -> None:
        self.name = name
        self._state = DriverState.FREE
        self._lock = RLock()

    def change(self, before: DriverState, after: DriverState) -> bool:
        with self._lock:                            # look and change in one step
            if self._state is not before:
                return False
            self._state = after
            return True

class Grid:
    SIZE = 10                                       # a square is 1 km wide

    def __init__(self) -> None:
        self._squares: dict[tuple[int, int], set[Driver]] = defaultdict(set)
        self._places: dict[Driver, Place] = {}
        self._lock = RLock()

    def put(self, d: Driver, p: Place) -> None:     # new, or moved
        with self._lock:
            if d in self._places:
                self._squares[self._square(self._places[d])].remove(d)
            self._places[d] = p
            self._squares[self._square(p)].add(d)

    def near(self, p: Place) -> list[Driver]:       # the nearest one first
        with self._lock:
            sx, sy = self._square(p)
            found = [d for x in (sx - 1, sx, sx + 1) for y in (sy - 1, sy, sy + 1)
                     for d in self._squares.get((x, y), ())]
            return sorted(found, key=lambda d: self._places[d].to(p))

    def _square(self, p: Place) -> tuple[int, int]:
        return p.x // self.SIZE, p.y // self.SIZE
```

## Write: ask one after the other
```java
enum TripState { SEARCHING, ACCEPTED, RUNNING, DONE, NOBODY }

class Trip {
    final String rider;
    final Place from, to;
    final int cents;                                    // fixed at the request
    final Set<Driver> askedBefore = new HashSet<>();
    TripState state = TripState.SEARCHING;
    Driver asked, driver;                               // both may be empty
    int until;

    Trip(String rider, Place from, Place to, int cents) {
        this.rider = rider; this.from = from; this.to = to; this.cents = cents;
    }
}
interface FareRule { int cents(int distance); }

class RideService {
    private final Grid grid;
    private final FareRule fare;
    private final IntSupplier clock;                    // seconds, handed in
    private final BiConsumer<String, String> phone;     // who, text
    private final Queue<Trip> trips = new ConcurrentLinkedQueue<>();

    RideService(Grid grid, FareRule fare, IntSupplier clock,
                BiConsumer<String, String> phone) {
        this.grid = grid; this.fare = fare; this.clock = clock; this.phone = phone;
    }
    Trip request(String rider, Place from, Place to) {
        Trip t = new Trip(rider, from, to, fare.cents(from.to(to)));
        trips.add(t);
        synchronized (t) { askNext(t); }
        return t;
    }
    void answer(Trip t, Driver d, boolean yes) {
        synchronized (t) {
            if (t.asked != d) return;                   // too late, or never asked
            t.asked = null;
            d.change(DriverState.ASKED, yes ? DriverState.DRIVING : DriverState.FREE);
            if (!yes) { askNext(t); return; }
            t.driver = d;
            t.state = TripState.ACCEPTED;
            phone.accept(t.rider, d.name + " is coming, " + t.cents);
        }
    }
    void tick() {                                       // a job calls this every second
        for (Trip t : trips)
            synchronized (t) {
                if (t.asked != null && clock.getAsInt() >= t.until)
                    answer(t, t.asked, false);
            }
    }
    void start(Trip t) { move(t, TripState.ACCEPTED, TripState.RUNNING); }
    void finish(Trip t) {
        move(t, TripState.RUNNING, TripState.DONE);
        t.driver.change(DriverState.DRIVING, DriverState.FREE);
    }
    private void move(Trip t, TripState from, TripState to) {
        synchronized (t) {
            if (t.state != from) throw new IllegalStateException("the trip is " + t.state);
            t.state = to;
        }
    }
    private void askNext(Trip t) {
        for (Driver d : grid.near(t.from)) {
            if (t.askedBefore.contains(d) || !d.change(DriverState.FREE, DriverState.ASKED))
                continue;                               // asked already, or not free
            t.askedBefore.add(d);
            t.asked = d;
            t.until = clock.getAsInt() + 15;
            phone.accept(d.name, "ride for " + t.rider + "?");
            return;
        }
        t.state = TripState.NOBODY;
        phone.accept(t.rider, "nobody is free");
    }
}
```
```python
class TripState(Enum):
    SEARCHING, ACCEPTED, RUNNING, DONE, NOBODY = range(5)

class Trip:
    def __init__(self, rider: str, start: Place, end: Place, cents: int) -> None:
        self.rider = rider
        self.start = start
        self.end = end
        self.cents = cents                          # fixed at the request
        self.asked_before: set[Driver] = set()
        self.state = TripState.SEARCHING
        self.asked: Driver | None = None
        self.driver: Driver | None = None
        self.until = 0
        self.lock = RLock()

FareRule = Callable[[int], int]

class RideService:
    def __init__(self, grid: Grid, fare: FareRule, clock: Callable[[], int],
                 phone: Callable[[str, str], None]) -> None:
        self._grid = grid
        self._fare = fare
        self._clock = clock                         # seconds, handed in
        self._phone = phone                         # who, text
        self._trips: list[Trip] = []

    def request(self, rider: str, start: Place, end: Place) -> Trip:
        t = Trip(rider, start, end, self._fare(start.to(end)))
        self._trips.append(t)
        with t.lock:
            self._ask_next(t)
        return t

    def answer(self, t: Trip, d: Driver, yes: bool) -> None:
        with t.lock:
            if t.asked is not d:
                return                              # too late, or never asked
            t.asked = None
            d.change(DriverState.ASKED, DriverState.DRIVING if yes else DriverState.FREE)
            if not yes:
                self._ask_next(t)
                return
            t.driver = d
            t.state = TripState.ACCEPTED
            self._phone(t.rider, f"{d.name} is coming, {t.cents}")

    def tick(self) -> None:                         # a job calls this every second
        for t in list(self._trips):
            with t.lock:
                if t.asked and self._clock() >= t.until:
                    self.answer(t, t.asked, False)

    def start(self, t: Trip) -> None:
        self._move(t, TripState.ACCEPTED, TripState.RUNNING)

    def finish(self, t: Trip) -> None:
        self._move(t, TripState.RUNNING, TripState.DONE)
        if t.driver:
            t.driver.change(DriverState.DRIVING, DriverState.FREE)

    def _move(self, t: Trip, before: TripState, after: TripState) -> None:
        with t.lock:
            if t.state is not before:
                raise ValueError(f"the trip is {t.state.name}")
            t.state = after

    def _ask_next(self, t: Trip) -> None:
        for d in self._grid.near(t.start):
            if d in t.asked_before or not d.change(DriverState.FREE, DriverState.ASKED):
                continue                            # asked already, or not free
            t.asked_before.add(d)
            t.asked = d
            t.until = self._clock() + 15
            self._phone(d.name, f"ride for {t.rider}?")
            return
        t.state = TripState.NOBODY
        self._phone(t.rider, "nobody is free")
```

```java
Grid grid = new Grid();
Driver cara = new Driver("Cara"), dev = new Driver("Dev");
grid.put(cara, new Place(12, 8));
grid.put(dev, new Place(18, 14));
int[] now = {0};
FareRule normal = distance -> 300 + 12 * distance;      // 3.00 and 1.20 for each km
FareRule rushHour = distance -> normal.cents(distance) * 150 / 100;
RideService service = new RideService(grid, rushHour, () -> now[0],
    (who, text) -> System.out.println(who + ": " + text));

Trip anna = service.request("Anna", new Place(11, 12), new Place(51, 32));
now[0] = 15;
service.tick();                                         // Cara did not answer
service.answer(anna, cara, true);                       // too late
service.answer(anna, dev, true);
service.start(anna);
service.finish(anna);
try { service.finish(anna); }
catch (IllegalStateException e) { System.out.println(e.getMessage()); }

List<Future<Boolean>> tries = new ArrayList<>();
try (ExecutorService pool = Executors.newFixedThreadPool(8)) {
    for (int i = 0; i < 20; i++)
        tries.add(pool.submit(() -> dev.change(DriverState.FREE, DriverState.ASKED)));
}
System.out.println(tries.stream().filter(Future::resultNow).count() + " of 20 got Dev");
```
```python
grid = Grid()
cara, dev = Driver("Cara"), Driver("Dev")
grid.put(cara, Place(12, 8))
grid.put(dev, Place(18, 14))
now = [0]

def normal(distance: int) -> int:
    return 300 + 12 * distance                      # 3.00 and 1.20 for each km

def rush_hour(distance: int) -> int:
    return normal(distance) * 150 // 100

service = RideService(grid, rush_hour, lambda: now[0],
                      lambda who, text: print(f"{who}: {text}"))

anna = service.request("Anna", Place(11, 12), Place(51, 32))
now[0] = 15
service.tick()                                      # Cara did not answer
service.answer(anna, cara, True)                    # too late
service.answer(anna, dev, True)
service.start(anna)
service.finish(anna)
try:
    service.finish(anna)
except ValueError as error:
    print(error)

with ThreadPoolExecutor(8) as pool:
    tries = [pool.submit(dev.change, DriverState.FREE, DriverState.ASKED)
             for _ in range(20)]
print(sum(t.result() for t in tries), "of 20 got Dev")
```
```text
Cara: ride for Anna?
Dev: ride for Anna?
Anna: Dev is coming, 1530
the trip is DONE
1 of 20 got Dev
```

::useq Cara does not answer, Dev comes
Anna:actor | service: RideService | Cara:actor | Dev:actor
0>1: request(from, to)
1>>2: ride for Anna?
1-->0: searching, 15.30
1>1: tick() after 15 seconds
1>>3: ride for Anna?
3>1: yes
1-->3: go to Anna
1>>0: Dev is coming
::

The program never **waits** for a driver. It writes down who was asked and until when, and goes on with other work. The answer comes back later as a new call.

And the price? For 6 km the normal rule says 3.00 + 6 × 1.20 = 10.20. The rush hour rule takes this result × 1.5, so 15.30. A higher price in busy hours is called **surge pricing**. It is worked out once, at the request, and stands in the trip.

## Change: two people want one driver
::lanes Anna and Ben, one free car
x: 0, 1, 2, 3, 4
lane for Anna :: 0-1 FREE to ASKED:ok; 1-4 the driver thinks
lane for Ben :: 1-2 not FREE any more:hot; 2-4 asks the next driver:ok
mark 1: only one change wins
::

`change(FREE, ASKED)` looks and changes in one step. It works only if the driver is still free. This is called **compare and set**. The list from the grid may be old, and that does no harm: the driver object has the last word.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Nobody in the nine squares | look at the next ring of squares, up to a limit
{good} Best driver, not nearest | the sorting becomes a rule (stars, way, waiting time)
{tcp} Anna cancels | a new state, and the driver who was asked is FREE again
{warm} The whole world | squares with names, called **geohash**, on many servers
::

## How to say it
> "A grid gives me drivers near the rider without measuring the way to all. I ask them one at a time. An offer has a time limit, and a job counts silence as a no. Driver and trip are two small state machines. The state ASKED protects a driver who is thinking: `change(FREE, ASKED)` is a compare and set, so two riders never get the same driver. The price comes from a strategy and is fixed in the trip."

## The official words
| They say | It means |
| **Matching** | Finding a driver for a rider |
| **Spatial index** | A structure that finds things near a place, here the grid |
| **Timeout** | The offer ends after 15 seconds without an answer |
| **CAS (compare and swap)** | Another name for compare and set |
| **ETA (estimated time of arrival)** | When the car will probably be there |

!! A grid of squares: look at your own square and the eight around it.
!! ASKED is a state of its own. A driver who is thinking is not free.
!! Do not wait for an answer. Write down who was asked and until when.

?? Why does the search look at nine squares and not at one?
At the edge of a square, the nearest driver can be just across the line.
?? What would go wrong without the state ASKED?
A driver who is thinking about one ride still looks free and gets a second offer.
?? Cara says yes after 20 seconds. What happens?
Nothing. The offer has moved on, and `answer` sees that Cara is not the one who is asked now.
?? How do you stop two riders from getting the same driver?
FREE to ASKED is one step with a check. For the second rider the check fails, and the next driver is asked.
?? Why is the price stored in the trip?
It was promised at the request. The rule may give another price an hour later.

title: Design a car rental
sum: The customer reserves a kind of car, not one car. A small plan counts the cars for every day, and the real car is chosen at the counter.
words: car rental system vehicle reservation booking date range overlap availability pickup return one way late fee pricing strategy add-ons maintenance observer low level design
code: cars cars cars
---
You reserve a small car in Graz from Thursday to Saturday. Three weeks before, nobody knows **which** car that will be. It is somewhere on the road. The rental firm only promises: "There will be a small car for you." This one idea makes the whole design easier.

> ex: A cup of coffee|You order a coffee, not a coffee in cup number 14. The café must only know that a clean cup will be there when your coffee is ready. If cup 14 breaks in the morning, nobody notices. If your order had said "cup 14", somebody would have to call you now.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} Does the customer choose one certain car? | "No, a kind: small, family, van." | reserve a kind, choose the car at pickup
{hot} May the car go back to another place? | "Yes, one way is possible." | the plan of two places changes
{good} What is the price made of? | "Days, kind, extras like a child seat. Weekends cost more." | a price rule for each day
{good} And if the car comes back late? | "Every late day costs double." | the plan must follow the truth
{warm} Driving licence, deposit, fuel? | "Not now." | leave out
::

## Name: a plan for every day
How do you know if a small car is free on Friday and Saturday? You count. For each place and each kind there is a list of days. It says how many cars **come** or **go** on that day. Added up from the left, you get the cars that stand there.

::cells Small cars in Graz
row day: 2, 3, 4, 5, 6, 7, 8
row change: none:dim, -1 Anna, -1 Ben, none:dim, +1 Anna:ok, none:dim, none:dim
row cars there: 2, 1, 0:hot, 0:hot, 1, 1, 1
note: Cara wants a small car on days 5 and 6. The lowest number there is 0, so the answer is no.
::

::lanes The same days, seen from the cars
x: day 2, 3, 4, 5, 6, 7, 8, 9
lane first car :: 1-4 Anna:ok
lane second car :: 2-6 Ben, goes to Linz:ok
lane Cara? :: 3-5 no car left:hot
::

Ben drives **one way**. That car leaves Graz on day 4 and never comes back. Instead Linz gets one more from day 8 on. In the plan this is easy: a minus in Graz and a plus in Linz.

> note: The day of return is not counted as used. A car that comes back on day 6 can leave again on day 6. With such ranges (first day in, last day out) two rentals fit together without a gap. They are called **half-open** ranges.

## Draw
::uml The classes
CarRental:hl@0,0 | - cars: List of Car | + reserve(wish): Rental | + pickUp(rental): Car | + bringBack(rental, today): int
DayPlan:new@1.4,0 | - change: int[] | + add(day, n) | + lowest(from, to): int
interface PriceRule@2.4,0 | + price(kind, day): int
Car@0,1.8 | + plate, kind | + place | + state
Rental:ok@1.1,1.8 | + cents | + state | + car: Car or empty
record Wish@2.4,1.8 | + customer, kind | + from, to | + start, end | + extras
CarRental *--> 0..* DayPlan
CarRental --> 1 PriceRule
CarRental *--> 0..* Car
CarRental ..> Rental: makes
Rental --> 0..1 Car: gets at pickup
Rental *--> 1 Wish
::

Look at the arrow from `Rental` to `Car`: **0..1**. Until the pickup it points to nothing. That is the whole idea in one arrow.

::state The life of a rental
s:start@0,0 | RESERVED@1,0 | OUT@2.6,0 | BACK:ok@4,0
s > RESERVED
RESERVED > OUT: pick up, car chosen
OUT > BACK: bring back
::

## Write: the plan
```java
import java.util.*;
import java.util.concurrent.*;

enum Kind {
    SMALL(4000), FAMILY(6500), VAN(9000);
    final int cents;                                        // for one day
    Kind(int cents) { this.cents = cents; }
}
enum Extra {
    CHILD_SEAT(700), INSURANCE(1200);
    final int cents;                                        // for one day
    Extra(int cents) { this.cents = cents; }
}
record Wish(String customer, Kind kind, String from, String to, int start, int end,
            Set<Extra> extras) { }

class DayPlan {                                             // one kind at one place
    static final int DAYS = 365;
    private final int[] change = new int[DAYS + 1];         // cars that come (+) or go (-)

    void add(int day, int n) { change[day] += n; }

    int lowest(int from, int to) {                          // on the days from .. to - 1
        int cars = 0, low = Integer.MAX_VALUE;
        for (int day = 0; day < to; day++) {
            cars += change[day];
            if (day >= from) low = Math.min(low, cars);
        }
        return low;
    }
}
```
```python
from collections import defaultdict
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from enum import Enum
from itertools import accumulate
from threading import RLock

class Kind(Enum):
    SMALL = 4000                                    # cents for one day
    FAMILY = 6500
    VAN = 9000

class Extra(Enum):
    CHILD_SEAT = 700                                # cents for one day
    INSURANCE = 1200

@dataclass(frozen=True)
class Wish:
    customer: str
    kind: Kind
    start_place: str
    end_place: str
    start: int
    end: int
    extras: frozenset[Extra] = frozenset()

class DayPlan:                                      # one kind at one place
    DAYS = 365

    def __init__(self) -> None:
        self._change = [0] * (self.DAYS + 1)        # cars that come (+) or go (-)

    def add(self, day: int, n: int) -> None:
        self._change[day] += n

    def lowest(self, start: int, end: int) -> int:  # on the days start .. end - 1
        cars = list(accumulate(self._change[:end]))
        return min(cars[start:])
```

## Write: reserve, pick up, bring back
```java
enum CarState { FREE, OUT, REPAIR }
enum RentalState { RESERVED, OUT, BACK }

class Car {
    final String plate;
    final Kind kind;
    String place;
    CarState state = CarState.FREE;
    Car(String plate, Kind kind, String place) {
        this.plate = plate; this.kind = kind; this.place = place;
    }
}
class Rental {
    final Wish wish;
    final int cents;
    RentalState state = RentalState.RESERVED;
    Car car;                                                // empty until the pickup
    Rental(Wish wish, int cents) { this.wish = wish; this.cents = cents; }
    void move(RentalState from, RentalState to) {
        if (state != from) throw new IllegalStateException("this rental is " + state);
        state = to;
    }
}
interface PriceRule { int price(Kind kind, int day); }

class CarRental {
    private record Key(String place, Kind kind) { }
    private final Map<Key, DayPlan> plans = new HashMap<>();
    private final List<Car> cars = new ArrayList<>();
    private final PriceRule rule;

    CarRental(PriceRule rule) { this.rule = rule; }

    synchronized void addCar(Car car) {
        cars.add(car);
        plan(car.place, car.kind).add(0, 1);
    }

    synchronized Rental reserve(Wish w) {
        boolean oneWay = !w.from().equals(w.to());
        DayPlan here = plan(w.from(), w.kind());
        if (here.lowest(w.start(), oneWay ? DayPlan.DAYS : w.end()) < 1)
            throw new IllegalStateException("no " + w.kind() + " in " + w.from());
        here.add(w.start(), -1);
        plan(w.to(), w.kind()).add(w.end(), 1);
        return new Rental(w, cost(w));
    }
    synchronized Car pickUp(Rental r) {                     // now a real car is chosen
        Car car = cars.stream().filter(c -> c.state == CarState.FREE
                && c.kind == r.wish.kind() && c.place.equals(r.wish.from()))
            .findFirst().orElseThrow(() -> new IllegalStateException("no car is here"));
        r.move(RentalState.RESERVED, RentalState.OUT);
        car.state = CarState.OUT;
        r.car = car;
        return car;
    }
    synchronized int bringBack(Rental r, int today) {
        r.move(RentalState.OUT, RentalState.BACK);
        Wish w = r.wish;
        r.car.place = w.to();
        r.car.state = CarState.FREE;
        plan(w.to(), w.kind()).add(w.end(), -1);            // the plan follows the truth
        plan(w.to(), w.kind()).add(today, 1);
        int cents = r.cents;
        for (int day = w.end(); day < today; day++) cents += 2 * rule.price(w.kind(), day);
        return cents;
    }
    private int cost(Wish w) {
        int cents = 0;
        for (int day = w.start(); day < w.end(); day++) {
            cents += rule.price(w.kind(), day);
            for (Extra e : w.extras()) cents += e.cents;
        }
        return cents;
    }
    private DayPlan plan(String place, Kind kind) {
        return plans.computeIfAbsent(new Key(place, kind), k -> new DayPlan());
    }
}
```
```python
class CarState(Enum):
    FREE, OUT, REPAIR = range(3)

class RentalState(Enum):
    RESERVED, OUT, BACK = range(3)

@dataclass
class Car:
    plate: str
    kind: Kind
    place: str
    state: CarState = CarState.FREE

@dataclass
class Rental:
    wish: Wish
    cents: int
    state: RentalState = RentalState.RESERVED
    car: Car | None = None                          # empty until the pickup

    def move(self, before: RentalState, after: RentalState) -> None:
        if self.state is not before:
            raise ValueError(f"this rental is {self.state.name}")
        self.state = after

PriceRule = Callable[[Kind, int], int]

class CarRental:
    def __init__(self, rule: PriceRule) -> None:
        self._plans: dict[tuple[str, Kind], DayPlan] = defaultdict(DayPlan)
        self._cars: list[Car] = []
        self._rule = rule
        self._lock = RLock()

    def add_car(self, car: Car) -> None:
        with self._lock:
            self._cars.append(car)
            self._plans[car.place, car.kind].add(0, 1)

    def reserve(self, w: Wish) -> Rental:
        with self._lock:
            one_way = w.start_place != w.end_place
            here = self._plans[w.start_place, w.kind]
            if here.lowest(w.start, DayPlan.DAYS if one_way else w.end) < 1:
                raise ValueError(f"no {w.kind.name} in {w.start_place}")
            here.add(w.start, -1)
            self._plans[w.end_place, w.kind].add(w.end, 1)
            return Rental(w, self._cost(w))

    def pick_up(self, r: Rental) -> Car:            # now a real car is chosen
        with self._lock:
            wanted = (CarState.FREE, r.wish.kind, r.wish.start_place)
            free = [c for c in self._cars if (c.state, c.kind, c.place) == wanted]
            if not free:
                raise ValueError("no car is here")
            r.move(RentalState.RESERVED, RentalState.OUT)
            r.car = free[0]
            r.car.state = CarState.OUT
            return r.car

    def bring_back(self, r: Rental, today: int) -> int:
        with self._lock:
            r.move(RentalState.OUT, RentalState.BACK)
            assert r.car is not None
            w = r.wish
            r.car.place = w.end_place
            r.car.state = CarState.FREE
            plan = self._plans[w.end_place, w.kind]
            plan.add(w.end, -1)                     # the plan follows the truth
            plan.add(today, 1)
            return r.cents + sum(2 * self._rule(w.kind, d) for d in range(w.end, today))

    def _cost(self, w: Wish) -> int:
        extras = sum(e.value for e in w.extras)
        return sum(self._rule(w.kind, d) + extras for d in range(w.start, w.end))
```

`reserve` never touches a car. It only looks at the plan. `pickUp` never touches the plan. It only looks at the cars in the yard.

```java
PriceRule weekend = (kind, day) -> day % 7 >= 5 ? kind.cents * 120 / 100 : kind.cents;
CarRental firm = new CarRental(weekend);                    // day 0 is a Monday
firm.addCar(new Car("G 11", Kind.SMALL, "Graz"));
firm.addCar(new Car("G 12", Kind.SMALL, "Graz"));
firm.addCar(new Car("G 77", Kind.VAN, "Graz"));

Rental anna = firm.reserve(new Wish("Anna", Kind.SMALL, "Graz", "Graz", 3, 6,
                                    Set.of(Extra.CHILD_SEAT)));
Rental ben = firm.reserve(new Wish("Ben", Kind.SMALL, "Graz", "Linz", 4, 8, Set.of()));
System.out.println("Anna " + anna.cents + ", Ben " + ben.cents);
try { firm.reserve(new Wish("Cara", Kind.SMALL, "Graz", "Graz", 5, 7, Set.of())); }
catch (IllegalStateException e) { System.out.println("Cara: " + e.getMessage()); }

System.out.println("Anna drives " + firm.pickUp(anna).plate);
System.out.println("Ben drives " + firm.pickUp(ben).plate);
System.out.println("Anna, two days late: " + firm.bringBack(anna, 8));
System.out.println("Ben, in time: " + firm.bringBack(ben, 8));
System.out.println(ben.car.plate + " is in " + ben.car.place);

Wish van = new Wish("guest", Kind.VAN, "Graz", "Graz", 20, 22, Set.of());
List<Future<Rental>> tries = new ArrayList<>();
try (ExecutorService pool = Executors.newFixedThreadPool(8)) {
    for (int i = 0; i < 20; i++) tries.add(pool.submit(() -> firm.reserve(van)));
}
long got = tries.stream().filter(f -> f.state() == Future.State.SUCCESS).count();
System.out.println(got + " of 20 guests has the van");
```
```python
def weekend(kind: Kind, day: int) -> int:
    return kind.value * 120 // 100 if day % 7 >= 5 else kind.value

firm = CarRental(weekend)                           # day 0 is a Monday
firm.add_car(Car("G 11", Kind.SMALL, "Graz"))
firm.add_car(Car("G 12", Kind.SMALL, "Graz"))
firm.add_car(Car("G 77", Kind.VAN, "Graz"))

anna = firm.reserve(Wish("Anna", Kind.SMALL, "Graz", "Graz", 3, 6,
                         frozenset({Extra.CHILD_SEAT})))
ben = firm.reserve(Wish("Ben", Kind.SMALL, "Graz", "Linz", 4, 8))
print(f"Anna {anna.cents}, Ben {ben.cents}")
try:
    firm.reserve(Wish("Cara", Kind.SMALL, "Graz", "Graz", 5, 7))
except ValueError as error:
    print("Cara:", error)

print("Anna drives", firm.pick_up(anna).plate)
bens_car = firm.pick_up(ben)
print("Ben drives", bens_car.plate)
print("Anna, two days late:", firm.bring_back(anna, 8))
print("Ben, in time:", firm.bring_back(ben, 8))
print(bens_car.plate, "is in", bens_car.place)

van = Wish("guest", Kind.VAN, "Graz", "Graz", 20, 22)
with ThreadPoolExecutor(8) as pool:
    tries = [pool.submit(firm.reserve, van) for _ in range(20)]
print(sum(t.exception() is None for t in tries), "of 20 guests has the van")
```
```text
Anna 14900, Ben 17600
Cara: no SMALL in Graz
Anna drives G 11
Ben drives G 12
Anna, two days late: 32500
Ben, in time: 17600
G 12 is in Linz
1 of 20 guests has the van
```

::stack What Anna pays, day by day
cols: day | small car | child seat | together
{tcp} 3, Thursday | 40.00 | 7.00 | 47.00
{tcp} 4, Friday | 40.00 | 7.00 | 47.00
{warm} 5, Saturday | 48.00 | 7.00 | 55.00
{good} Reserved price | | | **149.00**
{hot} 6 and 7, too late | 2 × 48.00 + 2 × 40.00 | | **+ 176.00**
::

## Change: two clerks, one key
At the counter two people ask for their small car in the same second. Both clerks look into the yard and see G 11. Without a lock, both write G 11 on their paper.

::useq pickUp looks and takes in one step
one: Clerk 1 | firm: CarRental | two: Clerk 2
0>1: pickUp(Anna)
2>1: pickUp(Ben)
2: waits
1-->0: G 11
1-->2: G 12
::

One lock for the whole firm is enough here. A rental firm makes a few reservations a second, and each needs far less than a millisecond. A one way trip also changes the plan of **two** places. With one lock per place you would have to take both, always in the same order, or you get a [deadlock](locks.html).

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Cancel a reservation | write the two numbers back: plus on the first day, minus on the last
{good} A car needs a repair | state REPAIR, and a minus in the plan for these days
{hot} Anna is late and Dev waits | the count falls below 0. Give Dev a bigger car for the same price (an upgrade)
{tcp} Tell the customer at every step | listeners, called after the lock is free, see [Observer](observer.html)
{warm} "I want exactly this old red car" | then one car has its own calendar, see [Meeting rooms](design-meeting-rooms.html)
::

## How to say it
> "Customers reserve a kind of car, not a car. For each place and kind I keep a plan with the number of cars that come and go on each day. A reservation is possible if the lowest count in its range is at least one. A one way trip is a minus in one place and a plus in the other. The real car is chosen at the pickup. The price rule works per day, so weekend prices and late fees use the same rule."

## The official words
| They say | It means |
| **Fleet** | All cars of the firm |
| **Vehicle category** | The kind of car: small, family, van |
| **Availability** | Whether a car is free in the wished time |
| **Overbooking** | More promises than cars |
| **Difference array, prefix sum** | The list of plus and minus, and adding it up from the left |

!! Reserve a kind of car. Choose the real car only at the counter.
!! A plan of plus and minus for each day answers "is one free?" with the lowest count.
!! A late return changes the plan too. The plan must follow the truth.

?? Why does the reservation not name a car?
Nobody knows weeks before which car will stand there. If one car breaks, only the plan changes, not the promises to customers.
?? How do you find out if a small car is free from day 5 to day 7?
Add up the changes from the left and take the lowest count on days 5 and 6. If it is at least 1, there is a car.
?? What does a one way trip do to the plan?
A minus in the first place from the first day on, and a plus in the other place on the last day. There is no plus in the first place.
?? Why can a car leave again on the day it came back?
The range is half-open: the first day counts, the last does not. So two rentals fit together without a gap.
?? Why is the price rule asked for each day and not for the whole trip?
Weekend, season and late days are all about single days. The trip only adds up the days.

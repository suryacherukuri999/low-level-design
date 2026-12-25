title: Design a food delivery service
sum: One order in the hands of three people: guest, kitchen, courier. Who may do which step, and how a free courier and a waiting order find each other.
words: food delivery service uber eats doordash zomato swiggy restaurant menu order courier delivery agent assignment nearest status state machine role strategy observer facade queue low level design
code: food food food
---
Anna orders a pizza. The kitchen cooks it, a courier brings it. Three people work on one order, and each may only do **their own** step. That is the first half of this question. The second half: when the pizza is ready, who brings it?

> ex: The baton in a relay race|In a relay race, only the runner with the baton may run. The next one waits with an open hand and starts when the baton is there. The first one cannot run a bit further "to help". An order is such a baton. It goes from the kitchen to the courier to the guest, and always one person holds it.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} Until when can the guest cancel? | "Until the kitchen starts to cook." | the state decides
{hot} Who chooses the courier? | "The program, somebody near and free." | a rule as an object
{hot} And if nobody is free? | "Then the order waits, the oldest first." | a queue
{good} Who hears about changes? | "Guest, kitchen and courier." | listeners
{warm} Payment, old orders? | "Not now." | as in the [Online shop](design-online-shop.html)
::

## Name: who may do what?
::state The life of an order
s:start@0,0 | PLACED@0.9,0 | ACCEPTED@2.1,0 | COOKING@3.3,0
REFUSED:bad@0.9,1.1 | CANCELLED:bad@2.1,1.1
DELIVERED:ok@1.1,2.2 | ON THE WAY@2.2,2.2 | READY@3.3,2.2
s > PLACED
PLACED > ACCEPTED: kitchen
ACCEPTED > COOKING: kitchen
PLACED > REFUSED: kitchen
PLACED > CANCELLED: guest
ACCEPTED > CANCELLED: guest
COOKING > READY: kitchen
READY > ON THE WAY: courier
ON THE WAY > DELIVERED: courier
::

On each arrow stands a person. So one rule has three parts: **from** where, **to** where, and **who**. Write these triples into a set, and the whole picture is in your program. A step is allowed if its triple is in the set. No `if` for each case.

## Draw
::uml The classes
FoodService:hl@0,0 | - listeners | + order(guest, restaurant, dishes) | + move(order, who, to)
Order:ok@1.5,0 | + id, guest, cents | + courier, or empty | - state: State | + move(who, to)
record Move@2.6,0 | + from, to | + who
Dispatch:new@0,1.7 | - free: List of Courier | - waiting: Queue of Order | + orderIsReady(order) | + courierIsFree(courier)
interface CourierRule@1.3,1.7 | + best(free, order): Courier
record Restaurant@2.4,1.7 | + name, place | + menu: Map
FoodService ..> Order: moves
Order --> 0..* Move: allowed
Order --> 1 Restaurant
FoodService --> 1 Dispatch
Dispatch --> 1 CourierRule
::

## Write: the order
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.*;

enum Role { GUEST, KITCHEN, COURIER }
enum State { PLACED, ACCEPTED, COOKING, READY, ON_THE_WAY, DELIVERED, REFUSED, CANCELLED }
record Move(State from, State to, Role who) { }

record Place(int x, int y) {
    int to(Place o) { return Math.abs(x - o.x) + Math.abs(y - o.y); }
}
record Restaurant(String name, Place place, Map<String, Integer> menu) { }
record Courier(String name, Place place) { }

class Order {
    private static final Set<Move> ALLOWED = Set.of(
        new Move(State.PLACED, State.ACCEPTED, Role.KITCHEN),
        new Move(State.PLACED, State.REFUSED, Role.KITCHEN),
        new Move(State.ACCEPTED, State.COOKING, Role.KITCHEN),
        new Move(State.COOKING, State.READY, Role.KITCHEN),
        new Move(State.READY, State.ON_THE_WAY, Role.COURIER),
        new Move(State.ON_THE_WAY, State.DELIVERED, Role.COURIER),
        new Move(State.PLACED, State.CANCELLED, Role.GUEST),
        new Move(State.ACCEPTED, State.CANCELLED, Role.GUEST));
    final int id, cents;
    final String guest;
    final Restaurant restaurant;
    volatile Courier courier;                           // empty until somebody is free
    private State state = State.PLACED;

    Order(int id, String guest, Restaurant restaurant, List<String> dishes) {
        this.id = id; this.guest = guest; this.restaurant = restaurant;
        this.cents = dishes.stream().mapToInt(restaurant.menu()::get).sum();
    }
    synchronized State state() { return state; }
    synchronized void move(Role who, State to) {
        if (!ALLOWED.contains(new Move(state, to, who)))
            throw new IllegalStateException(who + " cannot make " + to + " from " + state);
        if (who == Role.COURIER && courier == null)
            throw new IllegalStateException("no courier yet");
        state = to;
    }
}
```
```python
from collections import deque
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from enum import Enum
from itertools import count
from threading import RLock

class Role(Enum):
    GUEST, KITCHEN, COURIER = range(3)

class State(Enum):
    (PLACED, ACCEPTED, COOKING, READY, ON_THE_WAY,
     DELIVERED, REFUSED, CANCELLED) = range(8)

@dataclass(frozen=True)
class Place:
    x: int
    y: int

    def to(self, o: "Place") -> int:
        return abs(self.x - o.x) + abs(self.y - o.y)

@dataclass(frozen=True)
class Restaurant:
    name: str
    place: Place
    menu: dict[str, int]

@dataclass(frozen=True)
class Courier:
    name: str
    place: Place

class Order:
    ALLOWED = {                                     # from, to, who
        (State.PLACED, State.ACCEPTED, Role.KITCHEN),
        (State.PLACED, State.REFUSED, Role.KITCHEN),
        (State.ACCEPTED, State.COOKING, Role.KITCHEN),
        (State.COOKING, State.READY, Role.KITCHEN),
        (State.READY, State.ON_THE_WAY, Role.COURIER),
        (State.ON_THE_WAY, State.DELIVERED, Role.COURIER),
        (State.PLACED, State.CANCELLED, Role.GUEST),
        (State.ACCEPTED, State.CANCELLED, Role.GUEST),
    }

    def __init__(self, id: int, guest: str, restaurant: Restaurant,
                 dishes: list[str]) -> None:
        self.id = id
        self.guest = guest
        self.restaurant = restaurant
        self.cents = sum(restaurant.menu[d] for d in dishes)
        self.courier: Courier | None = None         # empty until somebody is free
        self.state = State.PLACED
        self._lock = RLock()

    def move(self, who: Role, to: State) -> None:
        with self._lock:
            if (self.state, to, who) not in self.ALLOWED:
                raise ValueError(
                    f"{who.name} cannot make {to.name} from {self.state.name}")
            if who is Role.COURIER and self.courier is None:
                raise ValueError("no courier yet")
            self.state = to
```

## Write: who brings it?
There are two lists: couriers who wait for an order, and orders that wait for a courier. If you think about it, one of them is **always empty**. If both had somebody, those two would already be on the road.

::cells Either couriers wait, or orders wait
row couriers at six: Cara:ok, Dev:ok
row orders at six: none:dim
row couriers at eight: none:dim
row orders at eight: order 7:warm, order 8:warm, order 9:warm
note: A minute later Dev is free again and gets order 7, because it has waited longest.
::

```java
interface CourierRule { Courier best(List<Courier> free, Order order); }

class Dispatch {                                        // two lists, one lock
    private final List<Courier> free = new ArrayList<>();
    private final Deque<Order> waiting = new ArrayDeque<>();
    private final CourierRule rule;

    Dispatch(CourierRule rule) { this.rule = rule; }

    synchronized void orderIsReady(Order order) {
        if (free.isEmpty()) { waiting.add(order); return; }
        Courier c = rule.best(free, order);
        free.remove(c);
        order.courier = c;
    }
    synchronized void courierIsFree(Courier c) {
        Order next = waiting.poll();                    // the oldest one
        if (next == null) free.add(c); else next.courier = c;
    }
}

class FoodService {
    private final List<Consumer<Order>> listeners = new CopyOnWriteArrayList<>();
    private final AtomicInteger lastId = new AtomicInteger();
    private final Dispatch dispatch;

    FoodService(Dispatch dispatch) { this.dispatch = dispatch; }

    void onChange(Consumer<Order> listener) { listeners.add(listener); }
    Order order(String guest, Restaurant r, List<String> dishes) {
        Order o = new Order(lastId.incrementAndGet(), guest, r, dishes);
        listeners.forEach(l -> l.accept(o));
        return o;
    }
    void move(Order o, Role who, State to) {
        o.move(who, to);                                // refuses wrong steps
        if (to == State.READY) dispatch.orderIsReady(o);
        if (to == State.DELIVERED) dispatch.courierIsFree(o.courier);
        listeners.forEach(l -> l.accept(o));
    }
}
```
```python
CourierRule = Callable[[list[Courier], Order], Courier]

class Dispatch:                                     # two lists, one lock
    def __init__(self, rule: CourierRule) -> None:
        self._free: list[Courier] = []
        self._waiting: deque[Order] = deque()
        self._rule = rule
        self._lock = RLock()

    def order_is_ready(self, order: Order) -> None:
        with self._lock:
            if not self._free:
                self._waiting.append(order)
                return
            c = self._rule(self._free, order)
            self._free.remove(c)
            order.courier = c

    def courier_is_free(self, c: Courier) -> None:
        with self._lock:
            if self._waiting:
                self._waiting.popleft().courier = c     # the oldest one
            else:
                self._free.append(c)

class FoodService:
    def __init__(self, dispatch: Dispatch) -> None:
        self._listeners: list[Callable[[Order], None]] = []
        self._ids = count(1)
        self._dispatch = dispatch

    def on_change(self, listener: Callable[[Order], None]) -> None:
        self._listeners.append(listener)

    def order(self, guest: str, r: Restaurant, dishes: list[str]) -> Order:
        o = Order(next(self._ids), guest, r, dishes)
        self._tell(o)
        return o

    def move(self, o: Order, who: Role, to: State) -> None:
        o.move(who, to)                             # refuses wrong steps
        if to is State.READY:
            self._dispatch.order_is_ready(o)
        if to is State.DELIVERED and o.courier:
            self._dispatch.courier_is_free(o.courier)
        self._tell(o)

    def _tell(self, o: Order) -> None:
        for listener in self._listeners:
            listener(o)
```

The rule for "best" is a [Strategy](strategy.html). Today it is the nearest courier. Tomorrow it may be the one with the fewest jobs today, so that all earn the same.

```java
CourierRule nearest = (free, order) -> Collections.min(free,
    Comparator.comparingInt(c -> c.place().to(order.restaurant.place())));
Dispatch dispatch = new Dispatch(nearest);
dispatch.courierIsFree(new Courier("Cara", new Place(9, 1)));
dispatch.courierIsFree(new Courier("Dev", new Place(3, 4)));
FoodService service = new FoodService(dispatch);
Restaurant luigi = new Restaurant("Luigi", new Place(2, 2),
    Map.of("pizza", 950, "soup", 480));
service.onChange(o -> { if (o.guest.equals("Anna")) System.out.println(o.state()); });
BiConsumer<FoodService, Order> cook = (s, o) -> {
    for (State to : List.of(State.ACCEPTED, State.COOKING, State.READY))
        s.move(o, Role.KITCHEN, to);
};
Order first = service.order("Anna", luigi, List.of("pizza", "soup"));
service.move(first, Role.KITCHEN, State.ACCEPTED);
service.move(first, Role.KITCHEN, State.COOKING);
try { service.move(first, Role.GUEST, State.CANCELLED); }
catch (IllegalStateException e) { System.out.println(e.getMessage()); }
service.move(first, Role.KITCHEN, State.READY);

Order second = service.order("Ben", luigi, List.of("soup"));
Order third = service.order("Eve", luigi, List.of("pizza"));
cook.accept(service, second);
cook.accept(service, third);
System.out.println("1 " + first.courier.name() + ", 2 " + second.courier.name()
    + ", 3 " + (third.courier == null ? "waits" : third.courier.name()));
service.move(first, Role.COURIER, State.ON_THE_WAY);
service.move(first, Role.COURIER, State.DELIVERED);
System.out.println("3 " + third.courier.name());

Dispatch evening = new Dispatch(nearest);
for (int i = 0; i < 5; i++) evening.courierIsFree(new Courier("c" + i, new Place(i, 0)));
FoodService busy = new FoodService(evening);
List<Order> orders = new ArrayList<>();
for (int i = 0; i < 20; i++) orders.add(busy.order("guest", luigi, List.of("soup")));
try (ExecutorService pool = Executors.newFixedThreadPool(8)) {
    for (Order o : orders) pool.submit(() -> cook.accept(busy, o));
}
var road = orders.stream().map(o -> o.courier).filter(Objects::nonNull).toList();
System.out.println(road.size() + " orders, " + new HashSet<>(road).size() + " couriers");
```
```python
def nearest(free: list[Courier], order: Order) -> Courier:
    return min(free, key=lambda c: c.place.to(order.restaurant.place))

def cook(s: FoodService, o: Order) -> None:
    for to in (State.ACCEPTED, State.COOKING, State.READY):
        s.move(o, Role.KITCHEN, to)

def anna(o: Order) -> None:
    if o.guest == "Anna":
        print(o.state.name)

dispatch = Dispatch(nearest)
dispatch.courier_is_free(Courier("Cara", Place(9, 1)))
dispatch.courier_is_free(Courier("Dev", Place(3, 4)))
service = FoodService(dispatch)
luigi = Restaurant("Luigi", Place(2, 2), {"pizza": 950, "soup": 480})
service.on_change(anna)
first = service.order("Anna", luigi, ["pizza", "soup"])
service.move(first, Role.KITCHEN, State.ACCEPTED)
service.move(first, Role.KITCHEN, State.COOKING)
try:
    service.move(first, Role.GUEST, State.CANCELLED)
except ValueError as error:
    print(error)
service.move(first, Role.KITCHEN, State.READY)

second = service.order("Ben", luigi, ["soup"])
third = service.order("Eve", luigi, ["pizza"])
cook(service, second)
cook(service, third)
names = [o.courier.name if o.courier else "waits" for o in (first, second, third)]
print("1 {}, 2 {}, 3 {}".format(*names))
service.move(first, Role.COURIER, State.ON_THE_WAY)
service.move(first, Role.COURIER, State.DELIVERED)
print("3", third.courier.name if third.courier else "waits")

evening = Dispatch(nearest)
for i in range(5):
    evening.courier_is_free(Courier(f"c{i}", Place(i, 0)))
busy = FoodService(evening)
orders = [busy.order("guest", luigi, ["soup"]) for _ in range(20)]
with ThreadPoolExecutor(8) as pool:
    for o in orders:
        pool.submit(cook, busy, o)
road = [o.courier for o in orders if o.courier]
print(f"{len(road)} orders, {len(set(road))} couriers")
```
```text
PLACED
ACCEPTED
COOKING
GUEST cannot make CANCELLED from COOKING
READY
1 Dev, 2 Cara, 3 waits
ON_THE_WAY
DELIVERED
3 Dev
5 orders, 5 couriers
```

::map Nearest to Luigi: Dev, 3 streets away. Cara is 8 away
size: 10, 5
px: 560
grid: 10, 5
path [good]: 3 4, 2 4, 2 2
path [dim]: 9 1, 9 2, 2 2
dot 2 2 [hot] a: Luigi
dot 3 4 [ok] r: Dev
dot 9 1 a: Cara
::

::useq Order 3 finds a courier
Kitchen:actor | service: FoodService | dispatch: Dispatch | Dev:actor
0>1: order 3 is READY
1>2: orderIsReady(3)
2-->1: nobody free, it waits
1-->0: ok
3>1: order 1 is DELIVERED
1>2: courierIsFree(Dev)
2-->1: Dev gets order 3
1-->3: next: order 3
::

## Change: two moments that go wrong
**One courier, two orders.** Two pizzas are ready in the same second, and both find Dev in the list of free couriers. `Dispatch` finds **and** removes Dev under its lock, so the second order gets Cara.

**They miss each other.** Imagine two locks, one for each list:

::lanes Two locks: order 7 waits for ever
x: 0, 1, 2, 3, 4
lane Order 7 :: 0-1 no courier is free; 3-4 goes into the queue:hot
lane Dev :: 1-2 no order waits; 2-3 joins the free couriers:hot
mark 4: both lists have somebody
::

Each side looked at the other list one moment too early. Now a cold pizza waits, and Dev waits too. With **one** lock for both lists this cannot happen. Things that belong together need one lock together.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Search by city and dish | a filter over the restaurants. For many of them a [Search engine](design-search-engine.html)
{good} Two orders on one way | the rule gets the queue too, and a courier has a list of orders
{tcp} The courier says no | back into the free list, and the order asks the next one, see [Ride hailing](design-ride-hailing.html)
{tcp} The couriers move all the time | the phone sends the place every few seconds, the rule reads the newest one
{warm} The kitchen has only 5 pizzas left | a stock with check and take in one step, see [Stock](design-inventory.html)
::

## How to say it
> "An order is a state machine, and each allowed step also says who may do it: guest, kitchen or courier. I keep these triples in a set. When the food is ready, a dispatcher gives it to the best free courier, by a strategy, or puts the order into a queue. A courier who becomes free takes the oldest order. Both lists are under one lock, so nobody gets two orders and nobody is forgotten. Guest, kitchen and courier are observers of the order."

## The official words
| They say | It means |
| **Assignment** | Which courier gets which order |
| **Transition table** | The set of triples: from, to, who |
| **Role-based access control** | Each role may do only its own steps |
| **FIFO (first in, first out)** | The oldest order gets the next courier |

!! A step has three parts: from, to, and who. Keep them in one table.
!! Either couriers wait or orders wait, never both. So both lists need one lock.
!! The rule for the best courier is a strategy: nearest today, fairest tomorrow.

?? Why can the guest not cancel while the kitchen cooks?
The triple (COOKING, CANCELLED, GUEST) is not in the set. The food is being made, so somebody has to pay for it.
?? Why is it not enough to check only from and to?
Then the guest could say that the food is ready, or the kitchen that it was delivered. The role is part of the rule.
?? All couriers are on the road. What happens to a ready order?
It goes into the queue. The next courier who becomes free takes the oldest order.
?? What can go wrong if the two lists have two locks?
The order sees no courier, the courier sees no order, and then both go into their lists and wait for each other.
?? How do you change "nearest" to "fewest jobs today"?
Write another rule and hand it to the dispatcher. No other class changes.

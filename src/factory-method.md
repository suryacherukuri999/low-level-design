title: Factory: one place that knows which class
sum: From a simple factory class to the real factory method pattern, and how to say the difference in one sentence.
words: factory method pattern factory pattern simple factory create registry supplier subclass decides open closed creation product creator if else switch
code: simple registry method
---
Sometimes the program only knows **while it runs** which kind of object it needs. A user clicks "van", a file says "PNG", a city has its own tickets. A **factory** is the one place that turns this wish into an object. There are two things with this name, and interviewers love to ask about the difference. We build both.

> ex: The kitchen window in a restaurant|You say "soup of the day". You never see the kitchen, and you do not know which cook makes it. On Monday it is tomato, on Tuesday carrot. You say the same sentence, the kitchen decides.

## Step 1: the simple factory
A rental shop has three vehicles. Without a factory, every screen has its own `if` chain (see [the letter O](ocp.html)). With a factory, the choice lives in **one** class.

::flow Without a factory: three screens, three copies of the same choice
Rent screen:s@0,0 | Price page:s@0,1 | Repair list:s@0,2
if bike, if van:x@1.3,0 | if bike, if van#2:x@1.3,1 | if bike, if van#3:x@1.3,2
A kayak arrives:hl@2.7,1
Rent screen > if bike, if van
Price page > if bike, if van#2
Repair list > if bike, if van#3
A kayak arrives => if bike, if van: change
A kayak arrives => if bike, if van#2: change
A kayak arrives => if bike, if van#3: change
::

::uml Everybody asks the factory, only the factory says new
RentalDesk@0,0 | + rent(kind, hours)
VehicleFactory:hl@2,0 | + create(kind): Vehicle
interface Vehicle@1,1 | + pricePerHour(): int
Bike@0,2 | Van@1,2 | Kayak:new@2,2
RentalDesk --> VehicleFactory: asks
RentalDesk ..> Vehicle: uses
VehicleFactory ..> Vehicle: makes
Bike ..|> Vehicle
Van ..|> Vehicle
Kayak ..|> Vehicle
::

```java
interface Vehicle { String name(); int pricePerHour(); }
record Bike() implements Vehicle {
    @Override public String name() { return "bike"; }
    @Override public int pricePerHour() { return 300; }
}
record Van() implements Vehicle {
    @Override public String name() { return "van"; }
    @Override public int pricePerHour() { return 1900; }
}

class VehicleFactory {
    Vehicle create(String kind) {
        return switch (kind) {
            case "bike" -> new Bike();
            case "van" -> new Van();
            default -> throw new IllegalArgumentException("we have no " + kind);
        };
    }
}

class RentalDesk {
    private final VehicleFactory factory = new VehicleFactory();
    int rent(String kind, int hours) { return factory.create(kind).pricePerHour() * hours; }
}

RentalDesk desk = new RentalDesk();
System.out.println(desk.rent("bike", 4));
System.out.println(desk.rent("van", 2));
try { desk.rent("ship", 1); }
catch (IllegalArgumentException e) { System.out.println(e.getMessage()); }
```
```python
from abc import ABC, abstractmethod

class Vehicle(ABC):
    @abstractmethod
    def price_per_hour(self) -> int: ...

class Bike(Vehicle):
    def price_per_hour(self) -> int:
        return 300

class Van(Vehicle):
    def price_per_hour(self) -> int:
        return 1900

class VehicleFactory:
    def create(self, kind: str) -> Vehicle:
        match kind:
            case "bike":
                return Bike()
            case "van":
                return Van()
        raise ValueError(f"we have no {kind}")

class RentalDesk:
    def __init__(self) -> None:
        self._factory = VehicleFactory()

    def rent(self, kind: str, hours: int) -> int:
        return self._factory.create(kind).price_per_hour() * hours

desk = RentalDesk()
print(desk.rent("bike", 4))
print(desk.rent("van", 2))
try:
    desk.rent("ship", 1)
except ValueError as e:
    print(e)
```
```text
1200
3800
we have no ship
```

This is called a **simple factory**. It is not one of the 23 patterns in the book, but it is what most people mean by "factory", and in interviews it is often all you need.

::useq The desk says a word and gets an object
You:actor | desk: RentalDesk | f: VehicleFactory | v: Van
0>1: rent("van", 2)
1>2: create("van")
new 2>3: create
2-->1: a Vehicle
1>3: pricePerHour()
3-->1: 1900
1-->0: 3800
::

## Step 2: a factory that never has to be opened
For the kayak you must still open the factory and add a `case`. If you want to avoid even that, let the kinds **register** themselves in a table: name → how to make it.

```java
import java.util.*;
import java.util.function.*;

interface Vehicle { int pricePerHour(); }

class VehicleRegistry {
    private final Map<String, Supplier<Vehicle>> makers = new TreeMap<>();

    void register(String kind, Supplier<Vehicle> maker) { makers.put(kind, maker); }

    Vehicle create(String kind) {
        Supplier<Vehicle> maker = makers.get(kind);
        if (maker == null) throw new IllegalArgumentException("only " + makers.keySet());
        return maker.get();
    }
}

VehicleRegistry vehicles = new VehicleRegistry();
vehicles.register("bike", () -> () -> 300);
vehicles.register("kayak", () -> () -> 800);             // new kind, no old code opened
System.out.println(vehicles.create("kayak").pricePerHour());
try { vehicles.create("ship"); }
catch (IllegalArgumentException e) { System.out.println(e.getMessage()); }
```
```python
from collections.abc import Callable
from dataclasses import dataclass

@dataclass(frozen=True)
class Vehicle:
    price_per_hour: int

class VehicleRegistry:
    def __init__(self) -> None:
        self._makers: dict[str, Callable[[], Vehicle]] = {}

    def register(self, kind: str, maker: Callable[[], Vehicle]) -> None:
        self._makers[kind] = maker

    def create(self, kind: str) -> Vehicle:
        if kind not in self._makers:
            raise ValueError("only [" + ", ".join(sorted(self._makers)) + "]")
        return self._makers[kind]()

vehicles = VehicleRegistry()
vehicles.register("bike", lambda: Vehicle(300))
vehicles.register("kayak", lambda: Vehicle(800))  # new kind, no old code opened
print(vehicles.create("kayak").price_per_hour)
try:
    vehicles.create("ship")
except ValueError as e:
    print(e)
```
```text
800
only [bike, kayak]
```

::tables The table inside the registry
[makers] kind, how to make it
bike, () -> new Bike()
van, () -> new Van()
kayak, () -> new Kayak() !new
::

`Supplier` in Java (and `Callable` in Python) is a small function that makes something when you call it. The table holds **recipes**, not finished vehicles.

## Step 3: the real factory method pattern
Now a different problem. A company builds ticket machines. The way of selling is always the same: show the price, take the money, print the ticket. But every city wants its **own ticket**.

The parent class writes the common way, and where a ticket is needed it calls a method that is still empty: `createTicket()`. This empty method is the **factory method**. Each city is a child class and fills it in.

::uml The parent knows when, the child knows what
abstract TicketMachine:hl@0.5,0 | + sell(zone): String | # createTicket(zone): Ticket *
RiverCityMachine@0,1 | # createTicket(zone)
HillTownMachine@1.1,1 | # createTicket(zone)
interface Ticket@2.4,0 | + text(): String
RiverTicket@2,1 | HillTicket@2.9,1
RiverCityMachine --|> TicketMachine
HillTownMachine --|> TicketMachine
TicketMachine ..> Ticket: needs
RiverTicket ..|> Ticket
HillTicket ..|> Ticket
::

```java
interface Ticket { String text(); int cents(); }

record RiverTicket(int zone) implements Ticket {
    @Override public String text() { return "River City, zone " + zone + ", 90 minutes"; }
    @Override public int cents() { return 200 + 80 * zone; }
}
record HillTicket() implements Ticket {
    @Override public String text() { return "Hill Town, cable car, one ride"; }
    @Override public int cents() { return 450; }
}

abstract class TicketMachine {
    protected abstract Ticket createTicket(int zone);         // the factory method

    final String sell(int zone) {                             // the same in every city
        Ticket t = createTicket(zone);
        return "paid " + t.cents() + " -> " + t.text();
    }
}

class RiverCityMachine extends TicketMachine {
    @Override protected Ticket createTicket(int zone) { return new RiverTicket(zone); }
}
class HillTownMachine extends TicketMachine {
    @Override protected Ticket createTicket(int zone) { return new HillTicket(); }
}

TicketMachine[] machines = {new RiverCityMachine(), new HillTownMachine()};
for (TicketMachine m : machines) System.out.println(m.sell(2));
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass

class Ticket(ABC):
    @abstractmethod
    def text(self) -> str: ...

    @abstractmethod
    def cents(self) -> int: ...

@dataclass(frozen=True)
class RiverTicket(Ticket):
    zone: int

    def text(self) -> str:
        return f"River City, zone {self.zone}, 90 minutes"

    def cents(self) -> int:
        return 200 + 80 * self.zone

class HillTicket(Ticket):
    def text(self) -> str:
        return "Hill Town, cable car, one ride"

    def cents(self) -> int:
        return 450

class TicketMachine(ABC):
    @abstractmethod
    def _create_ticket(self, zone: int) -> Ticket: ...  # the factory method

    def sell(self, zone: int) -> str:  # the same in every city
        t = self._create_ticket(zone)
        return f"paid {t.cents()} -> {t.text()}"

class RiverCityMachine(TicketMachine):
    def _create_ticket(self, zone: int) -> Ticket:
        return RiverTicket(zone)

class HillTownMachine(TicketMachine):
    def _create_ticket(self, zone: int) -> Ticket:
        return HillTicket()

machines: list[TicketMachine] = [RiverCityMachine(), HillTownMachine()]
for m in machines:
    print(m.sell(2))
```
```text
paid 360 -> River City, zone 2, 90 minutes
paid 450 -> Hill Town, cable car, one ride
```

::useq sell() is written once, the child fills in one step
You:actor | m: HillTownMachine | t: HillTicket
0>1: sell(2)
1>1: createTicket(2), the child answers
new 1>2: create
1>2: cents() and text()
2-->1: 450, "Hill Town ..."
1-->0: paid 450
::

## The difference in one sentence
::stack Two things with the word "factory"
cols: | Simple factory | Factory method
{eth} What it is | One class with a `create(kind)` | An empty method in a parent class
{good} Who decides | An `if`, a `switch` or a table | The child class
{tcp} Built with | [Composition](composition-over-inheritance.html): somebody has a factory | [Inheritance](inheritance.html): somebody **is** a creator
{warm} Use it when | The kind arrives as data | A fixed way of working needs its own part in each version
::

You have met factory methods in Java already: every collection has `iterator()`, and each one makes its own kind of [iterator](iterator.html).

## When not to
If there is one kind of object and no second one in sight, `new` is right. A factory with a single `case` is only a detour.

> tip: In an interview|Say it with the reason: "The kind of vehicle comes in as text, so I turn it into an object in one place. If a new kind comes, I add one class and one line." If they ask "is this the factory method pattern?", answer: "It is a simple factory. The pattern in the book lets a child class decide."

## The official words
| They say | It means |
| **Product, creator** | What is made (a ticket), and the class with the factory method |
| **Concrete class** | A real class behind the interface, such as `Van` |
| **Subclass** | The child class that decides which ticket is made |
| **Open-closed principle** | New kinds come in without opening old code |
| **Encapsulate object creation** | Only one place knows the word `new` |

!! A factory is the one place that knows which class to make.
!! A simple factory decides with a switch or a table. In the factory method pattern a child class decides.
!! I use a factory when the kind is known only while the program runs.

?? What is the job of a simple factory?
It turns a wish such as "van" into an object, in one single place.
?? Who decides about the class in the factory method pattern?
The child class, by filling in the empty method of the parent.
?? How can you add a new kind without opening the factory?
Let the kinds register themselves in a table from name to a small function that makes the object.
?? Which method in the ticket example is the factory method?
`createTicket`. The parent calls it, the city classes fill it in.
?? When is a factory too much?
When there is only one kind of object and no other in sight.

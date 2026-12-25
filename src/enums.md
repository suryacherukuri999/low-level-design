title: Enums: a short list of allowed values
sum: Why text is a bad way to store a size or a status, what an enum gives you, and how to guard the steps from one status to the next.
words: enum enumeration constants status type switch ordinal valueOf EnumMap state transition string typing mistake StrEnum auto fixed values
code: text size size size order order msg
---
An **enum** is a type with a short, fixed list of values. The word comes from *enumeration*, a list. A pizza is small, medium or large. There is no fourth size, and the computer knows it.

> ex: The buttons in a lift|A lift has a button for each floor. You cannot press "floor 2 and a half". With an enum the caller gets buttons. With a text field the caller gets an empty sheet of paper and may write anything.

## The problem: text accepts everything
A small pizza shop stores the size as text.

```java
class TextPizza {
    private final String size;
    TextPizza(String size) { this.size = size; }

    int cents() {
        if (size.equals("small")) return 650;
        if (size.equals("medium")) return 850;
        return 1050;                      // must be large, right?
    }
}

System.out.println(new TextPizza("small").cents());
System.out.println(new TextPizza("Small").cents());
System.out.println(new TextPizza("smal").cents());
```
```python
class TextPizza:
    def __init__(self, size: str) -> None:
        self._size = size

    def cents(self) -> int:
        if self._size == "small":
            return 650
        if self._size == "medium":
            return 850
        return 1050                       # must be large, right?

print(TextPizza("small").cents())
print(TextPizza("Small").cents())
print(TextPizza("smal").cents())
```
```text
650
1050
1050
```

Two guests pay for a large pizza and get a small one. There is no error message, nothing turns red. You will hear about it from angry customers.

::stack Which values can the field hold?
cols: Type of the field | Possible values | Who finds a mistake
{hot} Text (`String`, `str`) | small, Small, smal, tiny, hello ... without end | Your customer
{warm} Number | 1, 2, 3, but also 0, 17 and -4 | Somebody who still knows what 2 meant
{good} Enum | SMALL, MEDIUM, LARGE and nothing else | The compiler or the editor, at once
::

## The enum
```java
enum Size { SMALL, MEDIUM, LARGE }

Size wanted = Size.SMALL;
System.out.println(wanted);
System.out.println(wanted == Size.SMALL ? "yes, small" : "no");
```
```python
from enum import Enum

class Size(Enum):
    SMALL = "small"
    MEDIUM = "medium"
    LARGE = "large"

wanted = Size.SMALL
print(wanted.name)
print("yes, small" if wanted is Size.SMALL else "no")
```
```text
SMALL
yes, small
```

Each value exists exactly **once** in the program. That is why you may compare with `==` in Java and with `is` in Python. `Size.SMAL` is a mistake that Java finds before the program starts. In Python the editor or a type checker like mypy marks it, and at the latest that line stops with an error.

## Values that carry data
Every size has a diameter and a price. In Java and in Python an enum can store them, and it can have methods too. All facts about sizes stand together in one small table.

::uml An enum with data. Every value is one ready-made object
enum PizzaSize:hl@0.5,0 | SMALL | MEDIUM | LARGE | - cm: int | - cents: int | + cents(): int | + slices(): int
object SMALL: PizzaSize@-0.5,1 | cm = 24 | cents = 650
object MEDIUM: PizzaSize@0.5,1 | cm = 30 | cents = 850
object LARGE: PizzaSize@1.5,1 | cm = 36 | cents = 1050
SMALL: PizzaSize ..> PizzaSize
MEDIUM: PizzaSize ..> PizzaSize
LARGE: PizzaSize ..> PizzaSize
::

```java
enum PizzaSize {
    SMALL(24, 650), MEDIUM(30, 850), LARGE(36, 1050);

    private final int cm;
    private final int cents;

    PizzaSize(int cm, int cents) { this.cm = cm; this.cents = cents; }

    int cents() { return cents; }
    int slices() { return cm / 3; }
}

for (PizzaSize s : PizzaSize.values()) {
    System.out.println(s + " " + s.cents() + " cents, " + s.slices() + " slices");
}
```
```python
class PizzaSize(Enum):
    SMALL = (24, 650)
    MEDIUM = (30, 850)
    LARGE = (36, 1050)

    def __init__(self, cm: int, cents: int) -> None:
        self.cm = cm
        self.cents = cents

    def slices(self) -> int:
        return self.cm // 3

for s in PizzaSize:
    print(f"{s.name} {s.cents} cents, {s.slices()} slices")
```
```text
SMALL 650 cents, 8 slices
MEDIUM 850 cents, 10 slices
LARGE 1050 cents, 12 slices
```

From text to enum and back, for example when an order comes from a web page:

```java
PizzaSize fromWeb = PizzaSize.valueOf("large".toUpperCase());
System.out.println(fromWeb.name() + " costs " + fromWeb.cents());
try {
    PizzaSize.valueOf("SMAL");
} catch (IllegalArgumentException e) {
    System.out.println("we do not have this size");
}
```
```python
from_web = PizzaSize["large".upper()]
print(f"{from_web.name} costs {from_web.cents}")
try:
    PizzaSize["SMAL"]
except KeyError:
    print("we do not have this size")
```
```text
LARGE costs 1050
we do not have this size
```

::flow Text stops at the door, inside there are only enums
Web page:c@0,0 | Order desk:hl@1,0 | Kitchen:s@2,0 | Bill:s@2,1
Error message:bad@0,1
Web page > Order desk: "large"
Order desk > Kitchen: LARGE
Order desk > Bill: LARGE
Order desk => Error message: "smal"
::

## A status needs one thing more
The most common enum in interviews is a **status**: an order is `NEW`, `BAKING`, `ON_THE_WAY`, `DELIVERED` or `CANCELLED`. The enum says which states exist. It does **not** say which step is allowed. Nothing stops this line: `order.status = NEW`, two days after the delivery.

::state The allowed steps of an order
s:start@0,0 | NEW@1,0 | BAKING@2,0
CANCELLED:bad@1,1 | ON_THE_WAY@2,1 | DELIVERED:ok@2,2
s > NEW
NEW > BAKING: accept
BAKING > ON_THE_WAY: hand over
ON_THE_WAY > DELIVERED: arrive
NEW => CANCELLED: cancel
::

So write the rules down in one place, as a small table: from each status, which ones may follow?

```java
import java.util.*;

enum Status {
    NEW, BAKING, ON_THE_WAY, DELIVERED, CANCELLED;

    private static final Map<Status, Set<Status>> NEXT = new EnumMap<>(Map.of(
        NEW, EnumSet.of(BAKING, CANCELLED),
        BAKING, EnumSet.of(ON_THE_WAY),
        ON_THE_WAY, EnumSet.of(DELIVERED),
        DELIVERED, EnumSet.noneOf(Status.class),
        CANCELLED, EnumSet.noneOf(Status.class)));

    boolean canGoTo(Status next) { return NEXT.get(this).contains(next); }
}

class Order {
    private Status status = Status.NEW;

    void moveTo(Status next) {
        if (!status.canGoTo(next))
            throw new IllegalStateException(status + " cannot become " + next);
        status = next;
    }

    Status status() { return status; }
}
```
```python
from enum import Enum, auto

class Status(Enum):
    NEW = auto()
    BAKING = auto()
    ON_THE_WAY = auto()
    DELIVERED = auto()
    CANCELLED = auto()

    def can_go_to(self, next_: "Status") -> bool:
        return next_ in NEXT[self]

NEXT: dict[Status, set[Status]] = {
    Status.NEW: {Status.BAKING, Status.CANCELLED},
    Status.BAKING: {Status.ON_THE_WAY},
    Status.ON_THE_WAY: {Status.DELIVERED},
    Status.DELIVERED: set(),
    Status.CANCELLED: set(),
}

class Order:
    def __init__(self) -> None:
        self.status = Status.NEW

    def move_to(self, next_: Status) -> None:
        if not self.status.can_go_to(next_):
            raise RuntimeError(f"{self.status.name} cannot become {next_.name}")
        self.status = next_
```

```java
Order order = new Order();
order.moveTo(Status.BAKING);
System.out.println(order.status());
try {
    order.moveTo(Status.CANCELLED);
} catch (IllegalStateException e) {
    System.out.println(e.getMessage());
}
```
```python
order = Order()
order.move_to(Status.BAKING)
print(order.status.name)
try:
    order.move_to(Status.CANCELLED)
except RuntimeError as e:
    print(e)
```
```text
BAKING
BAKING cannot become CANCELLED
```

::useq The enum answers, the order decides
Your code | order: Order | status: Status
0>1: moveTo(CANCELLED)
1>2: canGoTo(CANCELLED)
2-->1: false
1-->0: error: BAKING cannot become CANCELLED
0: the status is still BAKING
::

## Different text or action for each value
Often you need one small thing per value: a message, a colour, a sound. Java's `switch` over an enum has a nice property: **forget a value, and the program does not compile.** So a new value can never be missed. Python has `match`; there a type checker finds the gap.

```java
enum Light { RED, YELLOW, GREEN }

class Driver {
    static String rule(Light light) {
        return switch (light) {
            case RED -> "stop";
            case YELLOW -> "get ready";
            case GREEN -> "go";
        };
    }
}

for (Light light : Light.values()) System.out.println(light + ": " + Driver.rule(light));
```
```python
from enum import Enum, auto

class Light(Enum):
    RED = auto()
    YELLOW = auto()
    GREEN = auto()

def rule(light: Light) -> str:
    match light:
        case Light.RED:
            return "stop"
        case Light.YELLOW:
            return "get ready"
        case Light.GREEN:
            return "go"

for light in Light:
    print(f"{light.name}: {rule(light)}")
```
```text
RED: stop
YELLOW: get ready
GREEN: go
```

::flow A new value appears. Who tells you about the missing case?
New value:hl@0,0.5 | switch, enum:s@1,0 | if chain, text:s@1,1
Compiler stops^you today:ok@2,0 | Nobody. A guest^finds it in June:bad@2,1
New value > switch, enum
New value > if chain, text
switch, enum +> Compiler stops^you today
if chain, text => Nobody. A guest^finds it in June
::

When every status also *behaves* differently (a vending machine reacts to the same button in four ways), an enum with a table is not enough. Then the [State pattern](state.html) helps.

## Never store the position
Java gives each value a number, the *ordinal*: NEW is 0, BAKING is 1. It is tempting to save this number in the database. One new value in the middle, and every old order means something else.

::cells The number 2 in the database, before and after a new value
row Number: 0, 1, 2, 3, 4
row Old list: NEW, BAKING, ON_THE_WAY:ok, DELIVERED, CANCELLED
row New list: NEW, PAID:new, BAKING:hot, ON_THE_WAY, DELIVERED
note: a pizza that was on its way is suddenly in the oven again. Save the name, never the position
::

## Enum or not?
::stack When an enum fits, and when not
cols: You have | Use
{good} A few values that programmers know: size, status, direction, role, colour of a chess piece | An enum
{good} Each value has a little data or one small rule | An enum with fields and methods
{warm} Each value has its own long behaviour | An [interface](interfaces.html) with one class per value
{hot} A list that grows while the program runs: products, users, cities | A class, and the list lives in the database
::

> tip: The test for an enum|Ask: "Must a programmer change the code when a new value appears?" If yes, an enum is right. If the shop owner should add values on a web page, it is data and not an enum.

## The official words
| They say | It means |
| **Constant** | A value that never changes, such as SMALL |
| **Type-safe** | Wrong values are found by the compiler, not by the customer |
| **Transition** | One step from a status to the next |
| **Magic string** | A bare text in the code that everybody must spell in the same way |

!! I use an enum for the status, so an impossible value cannot even be written down.
!! The enum lists the states. The allowed steps between them are a separate rule, and I keep it in one table.
!! In the database I save the name of the value, never its position.

?? What is wrong with text for a size or a status?
Every text is accepted, also a typing mistake. The error shows up late and in another place.
?? Can an enum have data and methods?
Yes, in Java and in Python. For example a price for each size and a method that counts the slices.
?? Does an enum stop an order from going back from delivered to new?
No. It only lists the possible values. You need a rule that says which step is allowed.
?? Why should you not store the ordinal?
It is only the position in the list. When somebody adds or moves a value, old numbers get a new meaning.
?? The shop owner wants to add new pizzas every week. Is Pizza an enum?
No. These are data that change without a new version of the program. Pizza is a class, and its objects come from the database.

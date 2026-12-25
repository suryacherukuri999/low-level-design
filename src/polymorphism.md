title: Polymorphism: one call, many answers
sum: How the same line of code does the right thing for every kind of object, what the computer does at that moment, and how it replaces long if chains.
words: polymorphism many forms overriding overloading dynamic dispatch runtime compile time duck typing if else chain switch type virtual method table late binding
code: bad good good over
---
**Polymorphism** is Greek for "many forms". In code it means: you write **one** call, and each object answers in **its own** way. The caller does not have to know which kind of object it is.

> ex: The end of the lesson|A teacher says one sentence: "Please pack your things." The pupil closes a book, the musician puts the violin in its case, the painter washes the brushes. One sentence, three different actions, and the teacher does not need to explain each one.

## The problem: asking everybody "what are you?"
A house has a water meter, a power meter and a gas meter. At the end of the month a program adds up the costs. The first version looks at the kind each time.

```java
record OldMeter(String kind, int used) {}

class OldBill {
    static int cents(OldMeter m) {
        if (m.kind().equals("water")) return m.used() * 2 + 300;
        if (m.kind().equals("power")) return m.used() * 32;
        if (m.kind().equals("gas")) return m.used() * 11 / 10 * 12;
        throw new IllegalArgumentException("unknown: " + m.kind());
    }
}

System.out.println(OldBill.cents(new OldMeter("power", 200)));
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class OldMeter:
    kind: str
    used: int

def old_cents(m: OldMeter) -> int:
    if m.kind == "water":
        return m.used * 2 + 300
    if m.kind == "power":
        return m.used * 32
    if m.kind == "gas":
        return m.used * 11 // 10 * 12
    raise ValueError(f"unknown: {m.kind}")

print(old_cents(OldMeter("power", 200)))
```
```text
6400
```

The same question comes back in other places: which unit do we print (litres, kWh, cubic metres)? Which colour has the chart? Each place gets its own `if` chain.

::cells The question "what are you?" in three places. Solar panels arrive
row costs(): water, power, gas, solar:hot
row unit(): water, power, gas, solar:hot
row colour(): water, power, gas, :gap
note: three chains, three changes. The last one was forgotten
::

## The idea: turn the chain by 90 degrees
Do not collect all kinds in one method. Give each kind its own class, and let it answer all questions about itself.

::uml Each meter knows its own price and its own unit
abstract Meter:hl@1,0 | # used: int | + cents(): int * | + unit(): String *
WaterMeter@0,1 | + cents(): int | + unit(): String | PowerMeter@1,1 | + cents(): int | + unit(): String | GasMeter@2,1 | + cents(): int | + unit(): String
WaterMeter --|> Meter
PowerMeter --|> Meter
GasMeter --|> Meter
::

```java
import java.util.*;

abstract class Meter {
    protected final int used;
    Meter(int used) { this.used = used; }

    abstract int cents();
    abstract String unit();
}

class WaterMeter extends Meter {
    WaterMeter(int litres) { super(litres); }
    @Override int cents() { return used * 2 + 300; }      // 300 cents basic price
    @Override String unit() { return "litres"; }
}

class PowerMeter extends Meter {
    PowerMeter(int kwh) { super(kwh); }
    @Override int cents() { return used * 32; }
    @Override String unit() { return "kWh"; }
}

class GasMeter extends Meter {
    GasMeter(int cubicMetres) { super(cubicMetres); }
    @Override int cents() { return used * 11 / 10 * 12; }  // to kWh, then the price
    @Override String unit() { return "cubic metres"; }
}
```
```python
from abc import ABC, abstractmethod

class Meter(ABC):
    def __init__(self, used: int) -> None:
        self._used = used

    @abstractmethod
    def cents(self) -> int: ...

    @abstractmethod
    def unit(self) -> str: ...

class WaterMeter(Meter):
    def cents(self) -> int:
        return self._used * 2 + 300       # 300 cents basic price

    def unit(self) -> str:
        return "litres"

class PowerMeter(Meter):
    def cents(self) -> int:
        return self._used * 32

    def unit(self) -> str:
        return "kWh"

class GasMeter(Meter):
    def cents(self) -> int:
        return self._used * 11 // 10 * 12  # to kWh, then the price

    def unit(self) -> str:
        return "cubic metres"
```

The bill has no `if` any more. It says the same sentence to everybody:

```java
List<Meter> house = List.of(new WaterMeter(900), new PowerMeter(200), new GasMeter(50));
int total = 0;
for (Meter m : house) {
    System.out.println(m.used + " " + m.unit() + ": " + m.cents());
    total += m.cents();
}
System.out.println("total " + total);
```
```python
house: list[Meter] = [WaterMeter(900), PowerMeter(200), GasMeter(50)]
total = 0
for m in house:
    print(f"{m._used} {m.unit()}: {m.cents()}")
    total += m.cents()
print(f"total {total}")
```
```text
900 litres: 2100
200 kWh: 6400
50 cubic metres: 660
total 9160
```

::useq The same question three times, three ways to calculate
bill | WaterMeter | PowerMeter | GasMeter
0>1: cents()
1-->0: 900 × 2 + 300 = 2100
0>2: cents()
2-->0: 200 × 32 = 6400
0>3: cents()
3-->0: 55 × 12 = 660
::

Solar panels arrive? One new class with a negative price. The bill, the list and the other meters stay as they are.

::uml Only one new class
Bill:dim@0,0 | + total(): int
abstract Meter:dim@1.5,0 | + cents(): int * | + unit(): String *
WaterMeter:dim@0,1 | PowerMeter:dim@1,1 | GasMeter:dim@2,1 | SolarMeter:new@3,1 | + cents(): int | + unit(): String
Bill --> * Meter
WaterMeter --|> Meter
PowerMeter --|> Meter
GasMeter --|> Meter
+ SolarMeter --|> Meter
::

## What the computer does at the call
The variable `m` has the type `Meter`. The object behind it is, say, a `GasMeter`. Two types, two jobs:

::stack Two types at one variable
cols: | Type of the variable | Type of the object
{plain} In our loop | `Meter` | `WaterMeter`, then `PowerMeter`, then `GasMeter`
{plain} Known | While you write the code | Only while the program runs
{plain} Decides | Which methods you **may** call | Which version **runs**
::

Every object carries a small hidden pointer to its class, and the class has a table of its methods. The call follows the pointer, looks into the table and jumps to the right code. This is called **dynamic dispatch** ("choose at run time"). It costs a few billionths of a second. In a normal program you will never notice it.

::flow The way of one call
m.cents():c@0,0 | The object behind m:s@1,0 | Its class GasMeter:s@2,0
Table of methods:st@2,1 | Code: 55 × 12:ok@1,1
m.cents() > The object behind m: 1
The object behind m > Its class GasMeter: 2. which class?
Its class GasMeter > Table of methods: 3. look up cents
Table of methods > Code: 55 × 12: 4. run
::

## Overriding and overloading: do not mix them up
Two words that sound the same and are asked in nearly every interview.

::stack Two different things
cols: | Overriding | Overloading
{plain} What | The child replaces a method of the parent | Several methods with one name but different inputs
{plain} Where | In two classes | In one class
{plain} Who chooses | The object, while the program runs | The compiler, before the program starts
{plain} Other name | Run-time polymorphism | Compile-time polymorphism
{good} In interviews | This is what people mean by "polymorphism" | Good to know, rarely needed
::

Overloading exists in Java. Python has only one method per name, the last one written. There you use default values instead.

```java
class Greeter {
    String hello(String name) { return "Hello " + name; }
    String hello(String name, int times) {
        return ("Hello " + name + " ").repeat(times).trim();
    }
}

Greeter g = new Greeter();
System.out.println(g.hello("Dev"));
System.out.println(g.hello("Dev", 2));
```
```python
class Greeter:
    def hello(self, name: str, times: int = 1) -> str:
        return " ".join([f"Hello {name}"] * times)

g = Greeter()
print(g.hello("Dev"))
print(g.hello("Dev", 2))
```
```text
Hello Dev
Hello Dev Hello Dev
```

## Polymorphism without a parent class
The common type may also be an [interface](interfaces.html). It is even the better choice when the classes share no code. In Python not even that is needed: whoever has a method `cents()` can be in the list (*duck typing*).

## When an if is fine
Do not turn every `if` into classes. An `if` about a **number** or a **yes/no** is normal: "is there enough money?". The warning sign is a chain that asks for the **kind** of a thing, and the same chain in a second place.

::activity Should this if chain become classes?
s:start@0,0
Does it ask for the kind of a thing?:d@1,0
Does the same question appear in other places?:d@1,1
Will new kinds come?:d@1,2
Make one class per kind:ok@1,3
Keep the if or a switch:hl@2,1
s > Does it ask for the kind of a thing?
Does it ask for the kind of a thing? > Does the same question appear in other places?: yes
Does the same question appear in other places? > Will new kinds come?: no
Does the same question appear in other places? > Make one class per kind: yes
Will new kinds come? > Make one class per kind: yes
Will new kinds come? > Keep the if or a switch: no
Does it ask for the kind of a thing? > Keep the if or a switch: no
::

> tip: You meet it everywhere|Most [design patterns](design-patterns.html) are polymorphism with a clever arrangement: [Strategy](strategy.html), [State](state.html), [Command](command.html), [Observer](observer.html). If you understand this page, half of the patterns are easy.

## The official words
| They say | It means |
| **Late binding** | Another name for dynamic dispatch: the method is chosen at the call |
| **Subtype** | A kind of something: `WaterMeter` is a subtype of `Meter` |
| **Static type, dynamic type** | The type of the variable, and the type of the object behind it |
| **Method signature** | The name of a method with the number and types of its inputs |
| **Virtual method** | A method that a child may replace. In Java nearly every method is one |

!! Polymorphism replaces "what are you?" by "do your job". The caller knows only the common type.
!! The type of the variable says what I may call. The type of the object decides which code runs.
!! An if chain about the kind of an object, repeated in several places, is my sign to use polymorphism.

?? What does polymorphism mean?
One call, many forms: each object reacts to the same call with its own version of the method.
?? What is dynamic dispatch?
While the program runs, the computer looks at the class of the object and picks the version of the method that belongs to it.
?? Overriding or overloading: which one happens while the program runs?
Overriding. Overloading is decided by the compiler from the number and the types of the inputs.
?? How do you add solar panels to the bill?
Write one new class with its own `cents()` and `unit()` and put an object of it into the list. The bill does not change.
?? When is a simple `if` better than classes?
When it asks for a number or a yes/no, or when the kinds are fixed and the question appears in one place only.

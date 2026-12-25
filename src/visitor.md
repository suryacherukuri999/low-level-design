title: Visitor: new work for old classes
sum: The things stay as they are, and a visitor who knows every kind of them brings the new work. Also: the modern way with a switch.
words: visitor pattern double dispatch accept visit element operation sealed switch pattern matching match singledispatch expression problem abstract syntax tree
code: one visit visit modern
---
You have a few kinds of things that rarely change. But new **work** on them comes all the time: calculate, print, export, check. The **visitor** pattern keeps the things small and puts each kind of work into a class of its own.

> ex: Experts in a museum|A museum has paintings, statues and coins. Before a journey, a packing expert walks from piece to piece. For a painting they bring a flat box, for a statue a crate. The next day an insurance expert walks the same way and writes prices. The pieces never move and learn nothing. The experts know what to do with each kind.

## The problem: every class learns everything
```java
record Painting(String name, int worth, int width, int height) {
    int insurance() { return worth / 1000; }
    String packing() { return "flat box"; }
    // cleaning plan, label for the wall, export for the web page, customs form ...
}
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Painting:
    name: str
    worth: int
    width: int
    height: int

    def insurance(self) -> int:
        return self.worth // 1000

    def packing(self) -> str:
        return "flat box"
    # cleaning plan, label for the wall, export for the web page, customs form ...
```

`Painting` should say what a painting **is**. Now it knows about insurance, boxes and customs. And "how do we pack?" is spread over all classes.

::cells Methods in the classes: one class holds one row
row Painting: insurance:hot, packing:hot, label:hot
row Statue: insurance, packing, label
row Coin: insurance, packing, label
note: The class Painting knows everything about paintings, also insurance and boxes
::

A visitor turns this round. One class holds the whole **column**: everything about insurance, for all kinds of pieces.

::cells With visitors: one class holds one column
row Painting: insurance:ok, packing, label
row Statue: insurance:ok, packing, label
row Coin: insurance:ok, packing, label
note: The class Insurance knows the prices for all three kinds, and nothing else
::

## The pattern
::uml Pieces accept, visitors know every kind
interface Exhibit@0.5,0 | + accept(v: Visitor)
interface Visitor:hl@2.4,0 | + painting(p: Painting) | + statue(s: Statue) | + coin(c: Coin)
record Painting@-0.4,1.3 | + accept(v)
record Statue@0.5,1.3 | + accept(v)
record Coin@1.3,1.3 | + accept(v)
PackingList:ok@2.1,1.3 | - lines: List
Insurance:new@3,1.3 | - total: int
Exhibit ..> Visitor: lets in
Painting ..|> Exhibit
Statue ..|> Exhibit
Coin ..|> Exhibit
PackingList ..|> Visitor
Insurance ..|> Visitor
::

Every piece gets **one** extra method: `accept`. It only says "I am a painting", by calling the right method of the visitor.

```java
import java.util.*;

interface Exhibit { void accept(Visitor v); }

interface Visitor {
    void painting(Painting p);
    void statue(Statue s);
    void coin(Coin c);
}

record Painting(String name, int worth, int width, int height) implements Exhibit {
    public void accept(Visitor v) { v.painting(this); }              // "I am a painting"
}
record Statue(String name, int worth, int kilos) implements Exhibit {
    public void accept(Visitor v) { v.statue(this); }
}
record Coin(String name, int worth) implements Exhibit {
    public void accept(Visitor v) { v.coin(this); }
}

class PackingList implements Visitor {
    final List<String> lines = new ArrayList<>();
    public void painting(Painting p) {
        lines.add("flat box " + (p.width() + 20) + " x " + (p.height() + 20) + " cm");
    }
    public void statue(Statue s) {
        lines.add(s.kilos() > 100 ? "crate, with a crane" : "crate");
    }
    public void coin(Coin c) { lines.add("small case"); }
}

class Insurance implements Visitor {
    int total = 0;
    public void painting(Painting p) { total += p.worth() / 1000; }
    public void statue(Statue s) { total += s.worth() / 2000; }      // hard to steal
    public void coin(Coin c) { total += c.worth() / 500; }           // easy to steal
}
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass

class Exhibit(ABC):
    @abstractmethod
    def accept(self, v: "Visitor") -> None: ...

class Visitor(ABC):
    @abstractmethod
    def painting(self, p: "Painting") -> None: ...
    @abstractmethod
    def statue(self, s: "Statue") -> None: ...
    @abstractmethod
    def coin(self, c: "Coin") -> None: ...

@dataclass(frozen=True)
class Painting(Exhibit):
    name: str
    worth: int
    width: int
    height: int
    def accept(self, v: Visitor) -> None:
        v.painting(self)  # "I am a painting"

@dataclass(frozen=True)
class Statue(Exhibit):
    name: str
    worth: int
    kilos: int
    def accept(self, v: Visitor) -> None:
        v.statue(self)

@dataclass(frozen=True)
class Coin(Exhibit):
    name: str
    worth: int
    def accept(self, v: Visitor) -> None:
        v.coin(self)

class PackingList(Visitor):
    def __init__(self) -> None:
        self.lines: list[str] = []
    def painting(self, p: Painting) -> None:
        self.lines.append(f"flat box {p.width + 20} x {p.height + 20} cm")
    def statue(self, s: Statue) -> None:
        self.lines.append("crate, with a crane" if s.kilos > 100 else "crate")
    def coin(self, c: Coin) -> None:
        self.lines.append("small case")

class Insurance(Visitor):
    def __init__(self) -> None:
        self.total = 0
    def painting(self, p: Painting) -> None:
        self.total += p.worth // 1000
    def statue(self, s: Statue) -> None:
        self.total += s.worth // 2000  # hard to steal
    def coin(self, c: Coin) -> None:
        self.total += c.worth // 500  # easy to steal
```

```java
List<Exhibit> hall = List.of(new Painting("Harbour", 80_000, 90, 60),
        new Statue("Runner", 40_000, 340), new Coin("Old penny", 6_000));

PackingList packing = new PackingList();
Insurance insurance = new Insurance();
for (Exhibit e : hall) {
    e.accept(packing);
    e.accept(insurance);
}
packing.lines.forEach(System.out::println);
System.out.println("insurance: " + insurance.total + " a month");
```
```python
hall: list[Exhibit] = [
    Painting("Harbour", 80_000, 90, 60),
    Statue("Runner", 40_000, 340),
    Coin("Old penny", 6_000),
]
packing = PackingList()
insurance = Insurance()
for e in hall:
    e.accept(packing)
    e.accept(insurance)
for line in packing.lines:
    print(line)
print(f"insurance: {insurance.total} a month")
```
```text
flat box 110 x 80 cm
crate, with a crane
small case
insurance: 112 a month
```

::cells The insurance visitor collects while it walks: 80 + 20 + 12
row Piece: Painting, Statue, Coin
row Adds: 80:ok, 20:ok, 12:ok
row Total: 80, 100, 112:hot
::

## Why does the piece call back?
`e.accept(insurance)` looks like a detour. Why not write `insurance.visit(e)` directly? Because the loop only knows "an exhibit". Only the piece itself knows that it is a statue. So two questions are answered one after the other. This is called *double dispatch*.

::useq Two questions, two calls
loop: the loop | e: Statue | v: Insurance
0>1: accept(v)
1: answers question 1: I am a statue
1>2: statue(this)
2: answers question 2: I do insurance
2-->1: done
1-->0: done
::

## The price: a new kind of piece
Now the museum gets an old **ship**. Every visitor must learn about ships: the packing list, the insurance, all of them.

::stack What is easy, what is hard?
cols: change | methods inside the classes | visitor
{good} New work (labels) | touch **every** class | one new class
{hot} New kind (ship) | one new class | touch **every** visitor
::

The compiler helps: a new method in `Visitor` breaks all visitors until they answer for ships. Nobody can forget one.

::flow What changes more often?
Kinds change:p@0,0 | Work changes:p@0,1
Normal methods in the classes:ok@1.9,0 | Visitor or switch:hl@1.9,1
Kinds change > Normal methods in the classes: a new kind every month
Work changes > Visitor or switch: a new report every month
::

## The modern short form
Newer languages can ask for the kind in a `switch`, and check that no kind is forgotten. For most programs this replaces the pattern.

```java
import java.util.*;

sealed interface Exhibit permits Painting, Statue, Coin { }          // only these three
record Painting(String name, int worth) implements Exhibit { }
record Statue(String name, int kilos) implements Exhibit { }
record Coin(String name) implements Exhibit { }

class Labels {
    static String label(Exhibit e) {
        return switch (e) {                               // no default: the compiler counts
            case Painting p -> p.name() + ", oil";
            case Statue s -> s.name() + ", " + s.kilos() + " kg, do not touch";
            case Coin c -> c.name() + ", please use the magnifier";
        };
    }
}

for (Exhibit e : List.of(new Painting("Harbour", 80_000), new Statue("Runner", 340)))
    System.out.println(Labels.label(e));
```
```python
from dataclasses import dataclass
from typing import assert_never

@dataclass(frozen=True)
class Painting:
    name: str
    worth: int

@dataclass(frozen=True)
class Statue:
    name: str
    kilos: int

@dataclass(frozen=True)
class Coin:
    name: str

Exhibit = Painting | Statue | Coin  # only these three

def label(e: Exhibit) -> str:
    match e:
        case Painting(name=n):
            return f"{n}, oil"
        case Statue(name=n, kilos=k):
            return f"{n}, {k} kg, do not touch"
        case Coin(name=n):
            return f"{n}, please use the magnifier"
        case _:
            assert_never(e)  # the type checker counts the kinds

items: list[Exhibit] = [Painting("Harbour", 80_000), Statue("Runner", 340)]
for item in items:
    print(label(item))
```
```text
Harbour, oil
Runner, 340 kg, do not touch
```

Java needs version 21 for this, Python 3.10 for `match` and 3.11 for `assert_never`.

## Where you meet it
Compilers and tools that read code: the code becomes a tree with a few kinds of nodes (number, plus, call), and new work comes all the time (check types, calculate, format). Python has the ready class `ast.NodeVisitor`, Java has `FileVisitor` for walking through folders.

::tree A visitor walks through 2 * (3 + 4)
times
  number 2
  plus
    number 3
    number 4
::

> tip: In an interview|This pattern is asked rarely, and it is easy to use it too early. One sentence is enough: "If new operations come often and the kinds are fixed, I would use a visitor, or a switch over sealed types."

## The official words
| They say | It means |
| **Element** | The thing that is visited, such as a statue |
| **Concrete visitor** | One kind of work, such as `Insurance` |
| **AST (abstract syntax tree)** | A program as a tree of numbers, signs and calls |
| **Pattern matching** | Asking for the kind of an object in a `switch` or `match` |
| **Expression problem** | Either new kinds are easy or new work is easy, but not both |

!! A visitor holds one kind of work for all kinds of things.
!! Each thing has only `accept`, which calls the right method of the visitor.
!! New work is easy, a new kind is expensive. With many new kinds, do not use it.

?? What does the method accept do?
It calls the method of the visitor that fits its own kind, for example `v.statue(this)`.
?? What is double dispatch?
The right code is found by two things: the kind of the piece and the kind of the visitor. That is why there are two calls.
?? What is easy to add with a visitor, and what is hard?
New work is one new class. A new kind of thing needs a change in every visitor.
?? How do you write the same idea in Java 21 without the pattern?
With a sealed interface and a switch over the types. The compiler checks that every kind is handled.
?? Where is the visitor used in practice?
In tools that walk through trees, for example compilers, code formatters and programs that walk through folders.

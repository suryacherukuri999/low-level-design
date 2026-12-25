title: Realization: keeping a promise
sum: The dashed line with the white triangle: how a class signs an interface, what the promise really includes, and how to check that everybody keeps it.
words: realization implements interface contract dashed line hollow triangle abc protocol multiple interfaces contract test skeleton default method
code: door door
---
**Realization** is the connection between a promise and a class that keeps it. In Java it is the word `implements`, in Python the class puts the abstract class in brackets. In a diagram it is a **dashed line with a white triangle**, and the triangle touches the promise.

> ex: A job advert|"Wanted: somebody who can open the shop at eight and close it at six." The advert does no work. Anna opens with a key, Ben with a code. Both can take the job, because both do what the advert says.

The [interface lesson](interfaces.html) explains why promises are useful. This page is about the line itself, and about the small print of the promise.

::uml Three locks keep the same promise in three ways
interface DoorLock:hl@1,0 | + tryOpen(input): boolean | + name(): String
KeyCardLock@0,1 | - cards: Set | + tryOpen(input) | + name() | PinLock@1,1 | - pin: String | - wrong: int | + tryOpen(input) | + name() | FingerLock@2,1 | - prints: List | + tryOpen(input) | + name()
KeyCardLock ..|> DoorLock
PinLock ..|> DoorLock
FingerLock ..|> DoorLock
::

## Dashed or solid?
Two lines have the same white triangle. The difference is what the child receives.

::stack Realization and inheritance
cols: | Realization | [Inheritance](inheritance.html)
{plain} Line | dashed, white triangle | solid, white triangle
{plain} Points to | an interface | a parent class
{plain} The child gets | only duties: "you must have these methods" | gifts: fields and finished code
{plain} How many (Java) | as many as you like | one
{plain} Sentence | "can work as a door lock" | "is a kind of publication"
::

## In code
```java
import java.util.*;

interface DoorLock {
    /** true: the door is open. false: refused. Never throws for a wrong input. */
    boolean tryOpen(String input);
    String name();
}

class KeyCardLock implements DoorLock {
    private final Set<String> cards;
    KeyCardLock(Set<String> cards) { this.cards = Set.copyOf(cards); }

    @Override public boolean tryOpen(String card) { return cards.contains(card); }
    @Override public String name() { return "key card"; }
}

class PinLock implements DoorLock {
    private final String pin;
    private int wrong = 0;
    PinLock(String pin) { this.pin = pin; }

    @Override public boolean tryOpen(String typed) {
        if (wrong >= 3) return false;             // locked after three mistakes
        if (pin.equals(typed)) { wrong = 0; return true; }
        wrong++;
        return false;
    }
    @Override public String name() { return "pin"; }
}
```
```python
from abc import ABC, abstractmethod

class DoorLock(ABC):
    @abstractmethod
    def try_open(self, input_: str) -> bool:
        """True: the door is open. False: refused. Never raises for a wrong input."""

    @abstractmethod
    def name(self) -> str: ...

class KeyCardLock(DoorLock):
    def __init__(self, cards: set[str]) -> None:
        self._cards = frozenset(cards)

    def try_open(self, input_: str) -> bool:
        return input_ in self._cards

    def name(self) -> str:
        return "key card"

class PinLock(DoorLock):
    def __init__(self, pin: str) -> None:
        self._pin = pin
        self._wrong = 0

    def try_open(self, input_: str) -> bool:
        if self._wrong >= 3:                      # locked after three mistakes
            return False
        if input_ == self._pin:
            self._wrong = 0
            return True
        self._wrong += 1
        return False

    def name(self) -> str:
        return "pin"
```

What if a class forgets a method? Java does not compile it. Python lets you write the class, but refuses when you try to make an object: "Can't instantiate abstract class".

::flow When is a missing method found?
Class without^name():bad@0,0.5
Java:s@1,0 | Python:s@1,1
Compiler error,^before any run:ok@2,0 | Error at PinLock("1234"),^when the object is made:w@2,1
Class without^name() > Java
Class without^name() > Python
Java > Compiler error,^before any run
Python > Error at PinLock("1234"),^when the object is made
::

## The small print: more than method names
The compiler checks names and types. But look at the comment above `tryOpen`: "Never throws for a wrong input." That is part of the promise too, and no compiler checks it. If one lock throws an error for a wrong card, the door program stops, although it was correct.

::stack What belongs to a complete promise
cols: Part | Our door lock | Who checks it
{good} Names, inputs, outputs | `tryOpen(String): boolean` | the compiler
{warm} What the answer means | true = the door is open now | only people and tests
{warm} What happens with bad input | false, never an error | only people and tests
{warm} What may stay different | how long it takes, how many tries | nobody, it is free
::

A class that breaks the small print is worse than one that forgets a method, because nobody notices it at once. The rule behind this is explained in [Children keep the promise](lsp.html).

## One test for all
So write **one** test for the promise and run it with every class that signs it. A new lock gets the test for free.

```java
class LockTest {
    static String check(DoorLock lock, String right) {
        if (lock.tryOpen("nonsense")) return lock.name() + ": opens for nonsense";
        if (lock.tryOpen("")) return lock.name() + ": opens for nothing";
        if (!lock.tryOpen(right)) return lock.name() + ": refuses the right input";
        return lock.name() + ": ok";
    }
}

System.out.println(LockTest.check(new KeyCardLock(Set.of("C-7")), "C-7"));
System.out.println(LockTest.check(new PinLock("4711"), "4711"));
```
```python
def check(lock: DoorLock, right: str) -> str:
    if lock.try_open("nonsense"):
        return f"{lock.name()}: opens for nonsense"
    if lock.try_open(""):
        return f"{lock.name()}: opens for nothing"
    if not lock.try_open(right):
        return f"{lock.name()}: refuses the right input"
    return f"{lock.name()}: ok"

print(check(KeyCardLock({"C-7"}), "C-7"))
print(check(PinLock("4711"), "4711"))
```
```text
key card: ok
pin: ok
```

::flow The same test, every lock
One test of^the promise:hl@0,1
KeyCardLock:s@1,0 | PinLock:s@1,1 | FingerLock:s@1,2
ok:ok@2,0 | ok#2:ok@2,1 | throws an error^for "":bad@2,2
One test of^the promise > KeyCardLock
One test of^the promise > PinLock
One test of^the promise > FingerLock
KeyCardLock +> ok
PinLock +> ok#2
FingerLock => throws an error^for ""
::

## Interface on top, shared code in the middle
All locks should count how often they were opened. Must every class write this again? No. Put an **abstract class** between the interface and the locks. It realizes the promise, does the shared part and leaves one step open.

::uml Promise, shared part, special part
interface DoorLock@1,0 | + tryOpen(input): boolean
abstract CountingLock:new@1,1 | - opened: int | + tryOpen(input): boolean | # fits(input): boolean *
KeyCardLock@0.4,2 | # fits(input) | PinLock@1.6,2 | # fits(input)
Door@2.4,0
CountingLock ..|> DoorLock
KeyCardLock --|> CountingLock
PinLock --|> CountingLock
Door --> DoorLock: knows only this
::

You find this shape all over the Java library: `List` is the interface, `AbstractList` the half-finished class, `ArrayList` the finished one. The user only ever says `List`.

::useq The door does not know which lock it has
Eve:actor | door: Door | lock: PinLock
0>1: push("4711")
1>2: tryOpen("4711")
2-->1: true
1-->0: opens
::

> tip: Reading the triangle|The triangle always touches the more general thing: the promise or the parent. Read from the class towards the triangle: "PinLock **can work as** DoorLock".

## The official words
| They say | It means |
| **Contract** | The whole promise: names, meanings and special cases |
| **Contract test** | One test that every class with this interface must pass |
| **Default method** | A method with finished code inside a Java interface |
| **Protocol** | Python's interface without signing: having the methods is enough |
| **Subtype** | A class that can stand where the promise is asked for |

!! Realization is a dashed line with a white triangle that touches the interface.
!! A promise is more than method names. What the answers mean belongs to it, and I check that with one test for all classes.
!! If several classes that sign the same interface share code, I put an abstract class in between.

?? What does the dashed line with the white triangle mean?
The class at the start keeps the promise of the interface at the triangle.
?? What is the difference from inheritance?
In inheritance the child gets fields and code from its parent. In realization it only gets duties.
?? Which part of a promise does the compiler not check?
What the answers mean, and what happens in special cases, for example "wrong input gives false and never an error".
?? How do you make sure that ten classes keep the same promise?
Write one test against the interface and run it with an object of each class.
?? When does an abstract class between interface and classes help?
When the classes share code. It does the shared part once and leaves the special step open.
